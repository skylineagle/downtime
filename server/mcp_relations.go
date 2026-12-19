package main

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

type windowLists struct {
	Tags      []string `json:"tags,omitempty" jsonschema:"Complete tag names. Omit to preserve. Empty array clears."`
	Affected  []impact `json:"affected,omitempty" jsonschema:"Complete impact list by target name, kind (service/site/system), severity name and note. Empty array clears."`
	Approvers []string `json:"approvers,omitempty" jsonschema:"Complete approver email list. Omit to preserve. Empty array clears."`
	Informed  []string `json:"informed,omitempty" jsonschema:"Complete informed email list. Omit to preserve. Empty array clears."`
}

func (a *mcpAPI) related(collection, id string) ([]*core.Record, error) {
	if id == "" {
		return nil, nil
	}
	return a.app.FindRecordsByFilter(collection, "downtime={:id}", "", 0, 0, dbx.Params{"id": id})
}

func (a *mcpAPI) named(ctx context.Context, collection, name, kind string) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return "", errors.New("provide a nonempty tag or target name")
	}
	rows, err := a.app.FindRecordsByFilter(collection, "name:lower={:name}", "", 1, 0, dbx.Params{"name": strings.ToLower(name)})
	if err != nil {
		return "", errSchedule
	}
	if len(rows) > 0 {
		if kind != "" && rows[0].GetString("kind") != kind {
			return "", errors.New("target kind differs from existing target")
		}
		return rows[0].Id, nil
	}
	body := map[string]string{"name": name}
	if kind != "" {
		body["kind"] = kind
	}
	var result windowID
	who := identity(ctx)
	err = a.call(ctx, who.remote, who.session, "POST", "/api/collections/"+collection+"/records", body, &result)
	return result.ID, err
}

type relationChange struct {
	collection, method, id string
	fields                 map[string]string
}

func (a *mcpAPI) prepare(ctx context.Context, id string, in windowLists, body map[string]any) ([]relationChange, error) {
	var changes []relationChange
	if in.Approvers != nil || in.Informed != nil {
		const col = "downtime_participants"
		rows, err := a.related(col, id)
		if err != nil {
			return nil, errSchedule
		}
		wanted := map[string]string{}
		for kind, emails := range map[string][]string{"approve": in.Approvers, "inform": in.Informed} {
			for _, email := range emails {
				u, err := a.app.FindAuthRecordByEmail("users", strings.TrimSpace(email))
				if err != nil || u.GetBool("disabled") || wanted[u.Id] != "" {
					return nil, errors.New("use unique email addresses of active Downtime users")
				}
				wanted[u.Id] = kind
			}
		}
		for _, p := range rows {
			uid, kind := p.GetString("user"), p.GetString("kind")
			if wanted[uid] == kind {
				delete(wanted, uid)
				continue
			}
			if (kind == "approve" && in.Approvers == nil) || (kind == "inform" && in.Informed == nil) {
				if wanted[uid] != "" {
					return nil, errors.New("supply both lists to change a participant's role")
				}
				continue
			}
			changes = append(changes, relationChange{col, "DELETE", p.Id, nil})
		}
		for uid, kind := range wanted {
			changes = append(changes, relationChange{col, "POST", "", map[string]string{"user": uid, "kind": kind}})
		}
	}
	if in.Affected != nil {
		const col = "downtime_affected"
		rows, err := a.related(col, id)
		if err != nil {
			return nil, errSchedule
		}
		existing := map[string]string{}
		for _, r := range rows {
			existing[r.GetString("target")] = r.Id
		}
		seen := map[string]bool{}
		for _, v := range in.Affected {
			if v.Kind != "" && v.Kind != "service" && v.Kind != "site" && v.Kind != "system" {
				return nil, errors.New("invalid target kind")
			}
			severity, err := a.app.FindFirstRecordByFilter("severities", "name_en:lower={:name} || name_he={:he}", dbx.Params{"name": strings.ToLower(v.Severity), "he": v.Severity})
			if err != nil {
				return nil, errors.New("unknown severity. Use a configured severity such as Full outage or Degraded")
			}
			target, err := a.named(ctx, "targets", v.Target, v.Kind)
			if err != nil {
				return nil, err
			}
			if seen[target] {
				return nil, errors.New("duplicate affected target")
			}
			seen[target] = true
			method := "POST"
			if existing[target] != "" {
				method = "PATCH"
			}
			changes = append(changes, relationChange{col, method, existing[target], map[string]string{"target": target, "severity": severity.Id, "note": v.Note}})
		}
		for _, r := range rows {
			target := r.GetString("target")
			if !seen[target] || existing[target] != r.Id {
				changes = append(changes, relationChange{col, "DELETE", r.Id, nil})
			}
		}
	}
	if in.Tags != nil {
		tags := []string{}
		for _, name := range in.Tags {
			tag, err := a.named(ctx, "tags", name, "")
			if err != nil {
				return nil, err
			}
			tags = append(tags, tag)
		}
		body["tags"] = tags
	}
	return changes, nil
}

func (a *mcpAPI) finish(ctx context.Context, id string, changes []relationChange, publish bool) error {
	who := identity(ctx)
	// Apply impact before sending any participant invitations.
	for _, col := range []string{"downtime_affected", "downtime_participants"} {
		for _, c := range changes {
			if c.collection != col {
				continue
			}
			path := "/api/collections/" + col + "/records"
			if c.id != "" {
				path += "/" + c.id
			}
			if c.fields != nil {
				c.fields["downtime"] = id
			}
			if err := a.call(ctx, who.remote, who.session, c.method, path, c.fields, nil); err != nil {
				return fmt.Errorf("partial update of %s: check %s before retrying", id, col)
			}
		}
	}
	if publish {
		if err := a.call(ctx, who.remote, who.session, "PATCH", windowsPath+"/"+id, map[string]string{"status": "pending"}, nil); err != nil {
			return errors.New("publish failed, review draft " + id)
		}
	}
	return nil
}
