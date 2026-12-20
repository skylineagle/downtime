package main

import (
	"bytes"
	"encoding/base64"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/Azure/go-ntlmssp"
	"github.com/pocketbase/pocketbase/core"
)

// Exchange Web Services: what on-prem Exchange offers over HTTPS when IMAP is off.

const (
	ewsPageSize     = 500
	ewsMaxResponse  = 64 << 20 // a message of inboxMaxBytes in base64, with room to spare
	ewsDefaultPath  = "/EWS/Exchange.asmx"
	ewsEnvelopeOpen = `<?xml version="1.0" encoding="utf-8"?>` +
		`<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"` +
		` xmlns:t="http://schemas.microsoft.com/exchange/services/2006/types"` +
		` xmlns:m="http://schemas.microsoft.com/exchange/services/2006/messages">` +
		`<soap:Header><t:RequestServerVersion Version="Exchange2010_SP2"/></soap:Header><soap:Body>`
	ewsEnvelopeClose = `</soap:Body></soap:Envelope>`
)

type ewsConfig struct {
	URL, User, Password string
	Mailbox             string // empty: the account's own
	CAFile              string
	SkipVerify          bool
}

func loadEWSConfig() ewsConfig {
	return ewsConfig{
		URL: env("EWS_URL", ""), User: env("EWS_USER", ""), Password: os.Getenv("EWS_PASSWORD"),
		Mailbox: env("EWS_MAILBOX", ""), CAFile: env("EWS_CA_FILE", ""),
		SkipVerify: env("EWS_INSECURE_SKIP_VERIFY", "") == "true",
	}
}

type ewsMailbox struct {
	app      core.App
	cfg      ewsConfig
	endpoint string
	client   *http.Client
	seen     map[string]bool
}

func (b *ewsMailbox) name() string {
	if b.cfg.Mailbox != "" {
		return b.cfg.Mailbox
	}
	return b.cfg.User
}

// poll lists the whole lookback each time, not only what is newer than the last message: mail
// rescued from Junk arrives in the inbox with its original, older date.
func (b *ewsMailbox) poll(store func(raw []byte) error) error {
	items, err := b.list()
	if err != nil {
		return err
	}
	seen := make(map[string]bool, len(items))
	for _, item := range items {
		if b.seen[item.ID.Value] {
			seen[item.ID.Value] = true
		}
	}
	b.seen = seen
	for _, item := range items {
		if seen[item.ID.Value] {
			continue
		}
		if err := b.read(item, store); err != nil {
			return err
		}
		seen[item.ID.Value] = true
	}
	return nil
}

func (b *ewsMailbox) read(item ewsItem, store func(raw []byte) error) error {
	if item.automatic() {
		b.app.Logger().Info("email skipped: automatic message", "class", item.Class, "received", item.Received)
		return nil
	}
	if item.Size > inboxMaxBytes {
		b.app.Logger().Warn("email skipped: too large", "bytes", item.Size, "received", item.Received)
		return nil
	}
	raw, err := b.fetch(item)
	var refused *ewsResponseError
	if errors.As(err, &refused) && !refused.temporary() { // gone, or Exchange can't export it
		b.app.Logger().Warn("email skipped: Exchange didn't return it", "received", item.Received, "error", err.Error())
		return nil
	}
	if err != nil {
		return err
	}
	return store(raw)
}

func (b *ewsMailbox) check(passed func(step string)) error {
	messages, err := b.request(`<m:GetFolder><m:FolderShape><t:BaseShape>Default</t:BaseShape></m:FolderShape>` +
		`<m:FolderIds>` + b.inboxID() + `</m:FolderIds></m:GetFolder>`)
	var refused *ewsResponseError
	if err == nil || errors.As(err, &refused) {
		passed("Signed in to " + b.endpoint + " as " + b.cfg.User)
	}
	if err != nil {
		return err
	}
	passed(fmt.Sprintf("Opened the inbox of %s: %d messages", b.name(), messages[0].Folder.Total))
	items, err := b.list()
	if err != nil {
		return err
	}
	passed(fmt.Sprintf("Listed the last %d days: %d messages", int(inboxLookback.Hours()/24), len(items)))
	if len(items) == 0 {
		return nil
	}
	raw, err := b.fetch(items[len(items)-1])
	if err != nil {
		return err
	}
	if _, err := parseMail(raw); err != nil {
		return fmt.Errorf("the newest message can't be parsed: %w", err)
	}
	passed("Read the newest message")
	return nil
}

// ---------------------------------------------------------------- operations

func (b *ewsMailbox) inboxID() string {
	if b.cfg.Mailbox == "" {
		return `<t:DistinguishedFolderId Id="inbox"/>`
	}
	return `<t:DistinguishedFolderId Id="inbox"><t:Mailbox><t:EmailAddress>` + escapeXML(b.cfg.Mailbox) +
		`</t:EmailAddress></t:Mailbox></t:DistinguishedFolderId>`
}

// list returns the messages of the lookback, oldest first.
func (b *ewsMailbox) list() ([]ewsItem, error) {
	since := time.Now().Add(-inboxLookback).UTC().Format(time.RFC3339)
	var items []ewsItem
	for {
		messages, err := b.request(fmt.Sprintf(`<m:FindItem Traversal="Shallow"><m:ItemShape><t:BaseShape>IdOnly</t:BaseShape>`+
			`<t:AdditionalProperties><t:FieldURI FieldURI="item:ItemClass"/><t:FieldURI FieldURI="item:Size"/>`+
			`<t:FieldURI FieldURI="item:DateTimeReceived"/></t:AdditionalProperties></m:ItemShape>`+
			`<m:IndexedPageItemView MaxEntriesReturned="%d" Offset="%d" BasePoint="Beginning"/>`+
			`<m:Restriction><t:IsGreaterThanOrEqualTo><t:FieldURI FieldURI="item:DateTimeReceived"/>`+
			`<t:FieldURIOrConstant><t:Constant Value="%s"/></t:FieldURIOrConstant></t:IsGreaterThanOrEqualTo></m:Restriction>`+
			`<m:SortOrder><t:FieldOrder Order="Ascending"><t:FieldURI FieldURI="item:DateTimeReceived"/></t:FieldOrder></m:SortOrder>`+
			`<m:ParentFolderIds>%s</m:ParentFolderIds></m:FindItem>`, ewsPageSize, len(items), since, b.inboxID()))
		if err != nil {
			return nil, err
		}
		page := messages[0].Page
		items = append(items, page.Items.List...)
		if page.Last || len(page.Items.List) == 0 {
			return items, nil
		}
	}
}

// fetch returns the message as it came in. It doesn't mark it as read.
func (b *ewsMailbox) fetch(item ewsItem) ([]byte, error) {
	messages, err := b.request(`<m:GetItem><m:ItemShape><t:BaseShape>IdOnly</t:BaseShape>` +
		`<t:IncludeMimeContent>true</t:IncludeMimeContent></m:ItemShape>` +
		`<m:ItemIds><t:ItemId Id="` + escapeXML(item.ID.Value) + `"/></m:ItemIds></m:GetItem>`)
	if err != nil {
		return nil, err
	}
	if len(messages[0].Items.List) == 0 {
		return nil, &ewsResponseError{Code: "NoItem", Text: "the answer holds no message"}
	}
	return base64.StdEncoding.DecodeString(strings.TrimSpace(messages[0].Items.List[0].MIME))
}

// ---------------------------------------------------------------- protocol

type ewsEnvelope struct {
	Body struct {
		Fault struct {
			Text string `xml:"faultstring"`
		} `xml:"Fault"`
		Response struct {
			Messages struct {
				List []ewsMessage `xml:",any"`
			} `xml:"ResponseMessages"`
		} `xml:",any"`
	} `xml:"Body"`
}

type ewsMessage struct {
	Class  string `xml:"ResponseClass,attr"`
	Code   string `xml:"ResponseCode"`
	Text   string `xml:"MessageText"`
	Folder struct {
		Total int `xml:"TotalCount"`
	} `xml:"Folders>Folder"`
	Page struct {
		Last  bool     `xml:"IncludesLastItemInRange,attr"`
		Items ewsItems `xml:"Items"`
	} `xml:"RootFolder"`
	Items ewsItems `xml:"Items"`
}

// The element is named after the kind of item: Message, MeetingRequest and so on.
type ewsItems struct {
	List []ewsItem `xml:",any"`
}

type ewsItem struct {
	ID struct {
		Value string `xml:"Id,attr"`
	} `xml:"ItemId"`
	Class    string `xml:"ItemClass"`
	Size     int    `xml:"Size"`
	Received string `xml:"DateTimeReceived"`
	MIME     string `xml:"MimeContent"`
}

// automatic covers out-of-office answers and bounces between Exchange users, whose messages
// may lack the headers parseMail looks for.
func (i ewsItem) automatic() bool {
	class := strings.ToUpper(i.Class)
	return strings.HasPrefix(class, "IPM.NOTE.RULES.") || strings.HasPrefix(class, "REPORT.")
}

// ewsResponseError is an answer from Exchange to a signed-in request it didn't carry out.
type ewsResponseError struct{ Code, Text string }

func (e *ewsResponseError) Error() string {
	switch e.Code {
	case "ErrorAccessDenied", "ErrorItemNotFound", "ErrorFolderNotFound":
		return fmt.Sprintf("%s (%s): the account may lack Full Access to the mailbox", e.Text, e.Code)
	case "ErrorNonExistentMailbox":
		return fmt.Sprintf("%s (%s): check EWS_MAILBOX", e.Text, e.Code)
	}
	return fmt.Sprintf("%s (%s)", e.Text, e.Code)
}

func (e *ewsResponseError) temporary() bool {
	switch e.Code {
	case "ErrorServerBusy", "ErrorTimeoutExpired", "ErrorInternalServerTransientError", "ErrorMailboxStoreUnavailable",
		"ErrorConnectionFailed", "ErrorMailboxMoveInProgress", "ErrorTooManyObjectsOpened", "ErrorExceededConnectionCount",
		"ErrorAccessDenied":
		return true
	}
	return false
}

func escapeXML(s string) string {
	var out bytes.Buffer
	_ = xml.EscapeText(&out, []byte(s))
	return out.String()
}

func (b *ewsMailbox) connect() error {
	if b.client != nil {
		return nil
	}
	u, err := url.Parse(b.cfg.URL)
	if err != nil || u.Scheme != "https" || u.Host == "" {
		return errors.New("EWS_URL must look like https://mail.corp.local" + ewsDefaultPath)
	}
	if strings.Trim(u.Path, "/") == "" {
		u.Path = ewsDefaultPath
	}
	tc, err := mailTLS(u.Hostname(), "EWS_CA_FILE", b.cfg.CAFile, b.cfg.SkipVerify)
	if err != nil {
		return err
	}
	b.endpoint = u.String()
	b.client = &http.Client{
		Timeout: time.Minute,
		// NTLM signs in a connection, not a request, so it can't work over HTTP/2. A transport
		// with its own TLS settings stays on HTTP/1.1.
		Transport: ntlmssp.Negotiator{RoundTripper: &http.Transport{TLSClientConfig: tc, IdleConnTimeout: 90 * time.Second}},
		// Exchange doesn't redirect this address; a login page or proxy does.
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
	return nil
}

// request returns at least one message, and an error unless all of them succeeded.
func (b *ewsMailbox) request(operation string) ([]ewsMessage, error) {
	if err := b.connect(); err != nil {
		return nil, err
	}
	req, err := http.NewRequest(http.MethodPost, b.endpoint, strings.NewReader(ewsEnvelopeOpen+operation+ewsEnvelopeClose))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "text/xml; charset=utf-8")
	req.SetBasicAuth(b.cfg.User, b.cfg.Password) // read by the NTLM transport, never sent like this
	res, err := b.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	body, err := io.ReadAll(io.LimitReader(res.Body, ewsMaxResponse))
	if err != nil {
		return nil, err
	}
	var envelope ewsEnvelope
	parseErr := xml.Unmarshal(body, &envelope)
	if err := ewsStatusError(res, envelope.Body.Fault.Text); err != nil {
		return nil, err
	}
	messages := envelope.Body.Response.Messages.List
	if parseErr != nil || len(messages) == 0 {
		return nil, errors.New("the answer isn't from Exchange Web Services: check EWS_URL")
	}
	for _, m := range messages {
		if m.Class != "Success" {
			return nil, &ewsResponseError{Code: m.Code, Text: m.Text}
		}
	}
	return messages, nil
}

func ewsStatusError(res *http.Response, fault string) error {
	switch res.StatusCode {
	case http.StatusOK:
		return nil
	case http.StatusUnauthorized:
		offered := strings.Join(res.Header.Values("WWW-Authenticate"), ", ")
		if lower := strings.ToLower(offered); !strings.Contains(lower, "ntlm") && !strings.Contains(lower, "negotiate") {
			return fmt.Errorf("the server doesn't offer NTLM login, only %q", offered)
		}
		return fmt.Errorf("%w: check EWS_USER and EWS_PASSWORD, and that the account isn't locked", errLoginRefused)
	case http.StatusForbidden:
		return errors.New("403 Forbidden: Exchange Web Services may be turned off for this account")
	case http.StatusNotFound:
		return errors.New("404 Not Found: check EWS_URL")
	}
	if fault != "" {
		return fmt.Errorf("%s: %s", res.Status, fault)
	}
	return fmt.Errorf("unexpected answer: %s", res.Status)
}
