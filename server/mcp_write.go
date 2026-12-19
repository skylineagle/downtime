package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

type mcpIdentity struct {
	user            *core.Record
	session, remote string
}

func identity(ctx context.Context) mcpIdentity { return ctx.Value(mcpUserKey{}).(mcpIdentity) }

type mcpAPI struct {
	app core.App
	mux func() (http.Handler, error)
}

// Dispatch in-process so PocketBase performs the same rule checks, request
// hooks, activity logging and notifications as it does for the web app.
func (a *mcpAPI) call(ctx context.Context, remote, session, method, path string, body, out any) error {
	mux, err := a.mux()
	if err != nil {
		return errSchedule
	}
	data, err := json.Marshal(body)
	if err != nil {
		return errSchedule
	}
	req, err := http.NewRequestWithContext(ctx, method, path, bytes.NewReader(data))
	if err != nil {
		return errSchedule
	}
	req.RemoteAddr = remote
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", session)
	res := httptest.NewRecorder()
	mux.ServeHTTP(res, req)
	if res.Code < 200 || res.Code >= 300 {
		return errors.New("Downtime rejected the request. Check permissions, fields and current status.")
	}
	if out != nil && json.Unmarshal(res.Body.Bytes(), out) != nil {
		return errSchedule
	}
	return nil
}

func (a *mcpAPI) tools(s *mcp.Server) {
	mcp.AddTool(s, &mcp.Tool{Name: "remind_approvers", Description: "Admin only. Resend approval emails to all pending approvers of a published window. Replaces previous links. Returns count sent."}, a.remind)
	mcp.AddTool(s, &mcp.Tool{Name: "comment_downtime", Description: "Admin only. Post a visible activity comment as yourself."}, a.comment)
	mcp.AddTool(s, &mcp.Tool{Name: "record_approval", Description: "Admin only. Record an assigned approver response received outside Downtime. Can replace an earlier answer. Use the downtime ID and approver email."}, a.record)
	mcp.AddTool(s, &mcp.Tool{Name: "decide_downtime", Description: "Approve or decline your own pending request. Use list_downtimes with awaitingMe first. May send notifications."}, a.decide)
	mcp.AddTool(s, &mcp.Tool{Name: "create_downtime", Description: "Admin only. Create a draft with name, start and end. Optionally add existing users by email. Publish explicitly to send invitations."}, a.create)
	mcp.AddTool(s, &mcp.Tool{Name: "edit_downtime", Description: "Admin only. Update supplied details, reschedule with both timestamps, or publish a draft. Publishing sends invitations and auto-approves if there are no approvers."}, a.edit)
	mcp.AddTool(s, &mcp.Tool{Name: "delete_downtime", Description: "Admin only. Permanently delete a downtime and its related records. Requires the exact current name for confirmation. Does not send cancellation emails.", Annotations: &mcp.ToolAnnotations{DestructiveHint: new(true)}}, a.remove)
}

type decisionInput struct {
	ID       string `json:"id"`
	Decision string `json:"decision" jsonschema:"approve or decline"`
	Reason   string `json:"reason,omitempty"`
}
type writeResult struct {
	ID     string `json:"id"`
	Result string `json:"result"`
}

var errAdmin = errors.New("only Downtime admins can manage windows")
var errPending = errors.New("no open approval waiting for you")

func (a *mcpAPI) decide(ctx context.Context, _ *mcp.CallToolRequest, in decisionInput) (*mcp.CallToolResult, writeResult, error) {
	who := identity(ctx)
	answer := map[string]string{"approve": "approved", "decline": "rejected"}[in.Decision]
	if answer == "" {
		return nil, writeResult{}, errors.New("choose approve or decline")
	}
	p, err := a.app.FindFirstRecordByFilter("downtime_participants", `downtime={:id} && user={:user} && kind="approve" && state="pending" && (downtime.status="pending" || downtime.status="attention")`, dbx.Params{"id": in.ID, "user": who.user.Id})
	if err != nil {
		return nil, writeResult{}, errPending
	}
	err = a.call(ctx, who.remote, who.session, "POST", "/api/participants/"+p.Id+"/decide", map[string]any{"decision": answer, "reason": in.Reason, "pendingOnly": true}, nil)
	return nil, writeResult{in.ID, answer}, err
}

type windowFields struct {
	windowLists
	Name     string  `json:"name,omitempty"`
	Start    string  `json:"start,omitempty" jsonschema:"RFC3339 timestamp with offset"`
	End      string  `json:"end,omitempty" jsonschema:"RFC3339 timestamp with offset"`
	Purpose  *string `json:"purpose,omitempty"`
	Meaning  *string `json:"meaning,omitempty"`
	Rollback *int    `json:"rollbackMinutes,omitempty"`
	Publish  bool    `json:"publish,omitempty"`
}
type createInput struct {
	windowFields
}
type editInput struct {
	ID string `json:"id"`
	windowFields
}
type deleteInput struct {
	ID          string `json:"id"`
	ConfirmName string `json:"confirmName"`
}

const windowsPath = "/api/collections/downtimes/records"

func (in windowFields) fields(create bool) (map[string]any, error) {
	body := map[string]any{}
	if create || in.Name != "" {
		name := strings.TrimSpace(in.Name)
		if name == "" {
			return nil, errors.New("a name is required")
		}
		body["name"] = name
	}
	if create || in.Start != "" || in.End != "" {
		start, e1 := time.Parse(time.RFC3339, in.Start)
		end, e2 := time.Parse(time.RFC3339, in.End)
		if e1 != nil || e2 != nil || !end.After(start) {
			return nil, errors.New("provide RFC3339 start and end with end after start")
		}
		body["start"] = start.UTC().Format(time.RFC3339Nano)
		body["end"] = end.UTC().Format(time.RFC3339Nano)
	}
	if in.Purpose != nil {
		body["purpose"] = *in.Purpose
	}
	if in.Meaning != nil {
		body["meaning"] = *in.Meaning
	}
	if in.Rollback != nil {
		body["rollback_minutes"] = *in.Rollback
	}
	return body, nil
}
func (a *mcpAPI) create(ctx context.Context, _ *mcp.CallToolRequest, in createInput) (*mcp.CallToolResult, writeResult, error) {
	who := identity(ctx)
	if who.user.GetString("role") != "admin" {
		return nil, writeResult{}, errAdmin
	}
	body, err := in.fields(true)
	if err != nil {
		return nil, writeResult{}, err
	}
	changes, err := a.prepare(ctx, "", in.windowLists, body)
	if err != nil {
		return nil, writeResult{}, err
	}
	body["status"] = "draft"
	var d windowID
	if err = a.call(ctx, who.remote, who.session, "POST", windowsPath, body, &d); err != nil {
		return nil, writeResult{}, err
	}
	if err = a.finish(ctx, d.ID, changes, in.Publish); err != nil {
		return nil, writeResult{}, err
	}
	return a.result(d.ID)
}
func (a *mcpAPI) result(id string) (*mcp.CallToolResult, writeResult, error) {
	d, err := a.app.FindRecordById("downtimes", id)
	if err != nil {
		return nil, writeResult{}, errSchedule
	}
	return nil, writeResult{id, d.GetString("status")}, nil
}

func (a *mcpAPI) edit(ctx context.Context, _ *mcp.CallToolRequest, in editInput) (*mcp.CallToolResult, writeResult, error) {
	who := identity(ctx)
	if who.user.GetString("role") != "admin" {
		return nil, writeResult{}, errAdmin
	}
	d, err := a.app.FindRecordById("downtimes", in.ID)
	if err != nil {
		return nil, writeResult{}, errors.New("downtime not found")
	}
	body, err := in.fields(false)
	if err != nil {
		return nil, writeResult{}, err
	}
	if in.Publish {
		if d.GetString("status") != "draft" || (in.Start == "" && (d.GetDateTime("start").IsZero() || !d.GetDateTime("end").Time().After(d.GetDateTime("start").Time()))) {
			return nil, writeResult{}, errors.New("only scheduled drafts can be published")
		}

	}
	changes, err := a.prepare(ctx, d.Id, in.windowLists, body)
	if err != nil {
		return nil, writeResult{}, err
	}
	if len(body) == 0 && len(changes) == 0 && !in.Publish && in.Approvers == nil && in.Informed == nil && in.Affected == nil {
		return nil, writeResult{}, errors.New("provide fields to edit")
	}
	if len(body) > 0 {
		if err = a.call(ctx, who.remote, who.session, "PATCH", windowsPath+"/"+d.Id, body, nil); err != nil {
			return nil, writeResult{}, err
		}
	}
	if err = a.finish(ctx, d.Id, changes, in.Publish); err != nil {
		return nil, writeResult{}, err
	}
	return a.result(d.Id)
}
func (a *mcpAPI) remove(ctx context.Context, _ *mcp.CallToolRequest, in deleteInput) (*mcp.CallToolResult, writeResult, error) {
	who := identity(ctx)
	if who.user.GetString("role") != "admin" {
		return nil, writeResult{}, errAdmin
	}
	d, err := a.app.FindRecordById("downtimes", in.ID)
	if err != nil || d.GetString("name") != in.ConfirmName {
		return nil, writeResult{}, errors.New("check downtime ID and exact name")
	}
	err = a.call(ctx, who.remote, who.session, "DELETE", windowsPath+"/"+d.Id, nil, nil)
	return nil, writeResult{d.Id, "deleted"}, err
}

type reminderResult struct {
	Sent int `json:"sent"`
}

func (a *mcpAPI) remind(ctx context.Context, _ *mcp.CallToolRequest, in windowID) (*mcp.CallToolResult, reminderResult, error) {
	who := identity(ctx)
	var out reminderResult
	if who.user.GetString("role") != "admin" {
		return nil, out, errAdmin
	}
	d, err := a.app.FindRecordById("downtimes", in.ID)
	if err != nil || (d.GetString("status") != "pending" && d.GetString("status") != "attention") || !d.GetDateTime("end").Time().After(time.Now()) {
		return nil, out, errors.New("select an open downtime awaiting approval")
	}
	err = a.call(ctx, who.remote, who.session, "POST", "/api/downtimes/"+d.Id+"/resend", map[string]string{}, &out)
	return nil, out, err
}

type commentInput struct {
	ID   string `json:"id"`
	Text string `json:"text"`
}

func (a *mcpAPI) comment(ctx context.Context, _ *mcp.CallToolRequest, in commentInput) (*mcp.CallToolResult, writeResult, error) {
	who := identity(ctx)
	if who.user.GetString("role") != "admin" {
		return nil, writeResult{}, errAdmin
	}
	text := strings.TrimSpace(in.Text)
	if text == "" {
		return nil, writeResult{}, errors.New("provide a comment")
	}
	err := a.call(ctx, who.remote, who.session, "POST", "/api/collections/activity/records", map[string]string{"downtime": in.ID, "actor": who.user.Id, "type": "comment", "text": text}, nil)
	return nil, writeResult{in.ID, "commented"}, err
}

type manualInput struct {
	ID       string `json:"id"`
	Email    string `json:"email"`
	Decision string `json:"decision" jsonschema:"approve or decline"`
	How      string `json:"how" jsonschema:"phone, in_person or other"`
	Note     string `json:"note,omitempty"`
}

func (a *mcpAPI) record(ctx context.Context, _ *mcp.CallToolRequest, in manualInput) (*mcp.CallToolResult, writeResult, error) {
	who := identity(ctx)
	if who.user.GetString("role") != "admin" {
		return nil, writeResult{}, errAdmin
	}
	answer := map[string]string{"approve": "approved", "decline": "rejected"}[in.Decision]
	if answer == "" || (in.How != "phone" && in.How != "in_person" && in.How != "other") {
		return nil, writeResult{}, errors.New("provide approve or decline and phone, in_person or other")
	}
	p, err := a.app.FindFirstRecordByFilter("downtime_participants", `downtime={:id} && kind="approve" && user.email={:email}`, dbx.Params{"id": in.ID, "email": strings.TrimSpace(in.Email)})
	if err != nil {
		return nil, writeResult{}, errors.New("no matching approver for this downtime")
	}
	err = a.call(ctx, who.remote, who.session, "POST", "/api/participants/"+p.Id+"/record", map[string]string{"decision": answer, "how": in.How, "note": in.Note}, nil)
	return nil, writeResult{in.ID, answer}, err
}
