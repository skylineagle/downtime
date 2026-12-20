package main

import (
	"encoding/base64"
	"encoding/binary"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"
)

type fakeMail struct{ id, class, raw string }

// fakeExchange signs in a connection, not a request, like IIS does with NTLM.
type fakeExchange struct {
	*httptest.Server
	mu        sync.Mutex
	signedIn  map[string]bool
	user      string // who signed in last
	logins    int
	fetched   int
	refuse    bool
	status    int    // answer signed-in requests with this instead
	errorCode string // answer GetFolder and FindItem with this
	itemError string // answer GetItem with this
	mail      []fakeMail
}

func newFakeExchange(t *testing.T) (*fakeExchange, ewsConfig) {
	x := &fakeExchange{signedIn: map[string]bool{}}
	x.Server = httptest.NewTLSServer(x)
	t.Cleanup(x.Close)
	ca := filepath.Join(t.TempDir(), "ca.pem")
	block := pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: x.Certificate().Raw})
	if err := os.WriteFile(ca, block, 0o600); err != nil {
		t.Fatal(err)
	}
	return x, ewsConfig{URL: x.URL, User: `CORP\svc-downtime`, Password: "secret", Mailbox: "answers@corp.local", CAFile: ca}
}

func ntlmChallenge() string {
	m := make([]byte, 52)
	copy(m, "NTLMSSP\x00")
	binary.LittleEndian.PutUint32(m[8:], 2)
	binary.LittleEndian.PutUint32(m[20:], 0x00880201) // unicode, NTLM, extended security, target info
	binary.LittleEndian.PutUint16(m[40:], 4)
	binary.LittleEndian.PutUint16(m[42:], 4)
	binary.LittleEndian.PutUint32(m[44:], 48)
	return base64.StdEncoding.EncodeToString(m)
}

func ntlmUser(message []byte) string {
	size, at := binary.LittleEndian.Uint16(message[36:]), binary.LittleEndian.Uint32(message[40:])
	return strings.ReplaceAll(string(message[at:at+uint32(size)]), "\x00", "")
}

func (x *fakeExchange) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	x.mu.Lock()
	defer x.mu.Unlock()
	body, _ := io.ReadAll(r.Body)
	if !x.signedIn[r.RemoteAddr] {
		_, token, _ := strings.Cut(r.Header.Get("Authorization"), " ")
		message, _ := base64.StdEncoding.DecodeString(token)
		switch {
		case len(message) > 8 && message[8] == 1:
			w.Header().Set("WWW-Authenticate", "NTLM "+ntlmChallenge())
			w.WriteHeader(http.StatusUnauthorized)
			return
		case len(message) > 8 && message[8] == 3:
			x.logins++
			x.user = ntlmUser(message)
		}
		if x.refuse || len(message) == 0 {
			w.Header().Add("WWW-Authenticate", "Negotiate")
			w.Header().Add("WWW-Authenticate", "NTLM")
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		x.signedIn[r.RemoteAddr] = true
	}
	if x.status != 0 {
		w.WriteHeader(x.status)
		return
	}
	fmt.Fprint(w, x.answer(string(body)))
}

var (
	offsetAttribute = regexp.MustCompile(`Offset="(\d+)"`)
	itemIDAttribute = regexp.MustCompile(`<t:ItemId Id="([^"]+)"`)
)

func (x *fakeExchange) answer(request string) string {
	operation := "GetItem"
	if strings.Contains(request, "<m:FindItem") {
		operation = "FindItem"
	} else if strings.Contains(request, "<m:GetFolder") {
		operation = "GetFolder"
	}
	wrap := func(class, code, inner string) string {
		return `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Header/><s:Body>` +
			`<m:` + operation + `Response xmlns:m="urn:m" xmlns:t="urn:t"><m:ResponseMessages><m:` + operation + `ResponseMessage ResponseClass="` + class + `">` +
			`<m:MessageText>Server says no.</m:MessageText><m:ResponseCode>` + code + `</m:ResponseCode>` + inner +
			`</m:` + operation + `ResponseMessage></m:ResponseMessages></m:` + operation + `Response></s:Body></s:Envelope>`
	}
	if operation == "GetItem" {
		if x.itemError != "" {
			return wrap("Error", x.itemError, "<m:Items/>")
		}
		x.fetched++
		for _, mail := range x.mail {
			if mail.id == itemIDAttribute.FindStringSubmatch(request)[1] {
				return wrap("Success", "NoError", `<m:Items><t:Message><t:MimeContent CharacterSet="UTF-8">`+
					base64.StdEncoding.EncodeToString([]byte(mail.raw))+`</t:MimeContent></t:Message></m:Items>`)
			}
		}
		return wrap("Error", "ErrorItemNotFound", "<m:Items/>")
	}
	if x.errorCode != "" {
		return wrap("Error", x.errorCode, "")
	}
	if !strings.Contains(request, "<t:EmailAddress>answers@corp.local</t:EmailAddress>") {
		return wrap("Error", "ErrorNonExistentMailbox", "")
	}
	if operation == "GetFolder" {
		return wrap("Success", "NoError", `<m:Folders><t:Folder><t:TotalCount>`+strconv.Itoa(len(x.mail))+`</t:TotalCount></t:Folder></m:Folders>`)
	}
	// Two at a time, whatever was asked for, so reading more than one page is covered.
	from, _ := strconv.Atoi(offsetAttribute.FindStringSubmatch(request)[1])
	from = min(from, len(x.mail))
	to := min(from+2, len(x.mail))
	items := ""
	for _, mail := range x.mail[from:to] {
		items += `<t:Message><t:ItemId Id="` + mail.id + `" ChangeKey="x"/><t:ItemClass>` + mail.class + `</t:ItemClass><t:Size>100</t:Size></t:Message>`
	}
	return wrap("Success", "NoError", fmt.Sprintf(`<m:RootFolder IncludesLastItemInRange="%t"><t:Items>%s</t:Items></m:RootFolder>`, to == len(x.mail), items))
}

func (x *fakeExchange) add(id, class, from, text string) {
	x.mail = append(x.mail, fakeMail{id, class, "From: " + from + "\r\nMessage-ID: <" + id + "@v>\r\nSubject: Re:\r\n\r\n" + text})
}

func TestEWSRepliesAreStored(t *testing.T) {
	f := newReplyFixture(t)
	d := f.downtime(time.Now().Add(48*time.Hour), "pending")
	u, _ := f.user("vendor@outside.example", "user")
	p := f.approver(d, u)
	x, cfg := newFakeExchange(t)
	x.add("one", "IPM.Note", "stranger@x.example", "hi")
	x.add("two", "IPM.Note.Rules.OofTemplate.Microsoft", "vendor@outside.example", "away")
	x.add("three", "IPM.Note", "vendor@outside.example", "Yes, fine.")
	b := &inbox{app: f.app, source: &ewsMailbox{app: f.app, cfg: cfg}}

	if err := b.poll(); err != nil {
		t.Fatal(err)
	}
	rs := f.replies()
	if len(rs) != 1 || rs[0].GetString("participant") != p.Id || rs[0].GetString("text") != "Yes, fine." {
		t.Fatalf("replies: %v", rs)
	}
	if x.user != "svc-downtime" || x.fetched != 2 {
		t.Fatalf("signed in as %q, fetched %d", x.user, x.fetched)
	}

	// Only new mail is fetched, also when it sorts before what was already read (rescued from Junk).
	x.add("four", "IPM.Note", "vendor@outside.example", "One more thing")
	x.mail = append(x.mail[3:], x.mail[:3]...)
	if err := b.poll(); err != nil {
		t.Fatal(err)
	}
	if len(f.replies()) != 2 || x.fetched != 3 {
		t.Fatalf("%d replies, fetched %d", len(f.replies()), x.fetched)
	}

	// One message Exchange can't return doesn't hold up the rest; a busy server is asked again.
	x.add("five", "IPM.Note", "vendor@outside.example", "Last one")
	x.itemError = "ErrorServerBusy"
	if err := b.poll(); err == nil {
		t.Fatal("a busy server isn't reported")
	}
	x.itemError = ""
	if err := b.poll(); err != nil || len(f.replies()) != 3 {
		t.Fatalf("not read again: %v, %d replies", err, len(f.replies()))
	}
	x.add("six", "IPM.Note", "vendor@outside.example", "broken")
	x.itemError = "ErrorMimeContentConversionFailed"
	if err := b.poll(); err != nil {
		t.Fatalf("one bad message stops the rest: %v", err)
	}
}

func TestEWSCheckNamesTheProblem(t *testing.T) {
	for name, c := range map[string]struct {
		breaks func(*fakeExchange, *ewsConfig)
		want   string // empty: passes
		steps  int
	}{
		"works":         {func(*fakeExchange, *ewsConfig) {}, "", 4},
		"password":      {func(x *fakeExchange, _ *ewsConfig) { x.refuse = true }, "EWS_PASSWORD", 0},
		"forbidden":     {func(x *fakeExchange, _ *ewsConfig) { x.status = 403 }, "turned off for this account", 0},
		"login page":    {func(x *fakeExchange, _ *ewsConfig) { x.status = 302 }, "302", 0},
		"access":        {func(x *fakeExchange, _ *ewsConfig) { x.errorCode = "ErrorItemNotFound" }, "Full Access", 1},
		"wrong mailbox": {func(_ *fakeExchange, c *ewsConfig) { c.Mailbox = "typo@corp.local" }, "EWS_MAILBOX", 1},
		"unknown CA":    {func(_ *fakeExchange, c *ewsConfig) { c.CAFile = "" }, "certificate", 0},
		"plain http":    {func(_ *fakeExchange, c *ewsConfig) { c.URL = "http://mail.corp.local" }, "https://", 0},
	} {
		t.Run(name, func(t *testing.T) {
			x, cfg := newFakeExchange(t)
			x.add("one", "IPM.Note", "a@v", "hi")
			c.breaks(x, &cfg)
			steps := 0
			err := (&ewsMailbox{cfg: cfg}).check(func(string) { steps++ })
			if steps != c.steps || (err == nil) != (c.want == "") || err != nil && !strings.Contains(err.Error(), c.want) {
				t.Fatalf("%d steps, then %v", steps, err)
			}
		})
	}
}

func TestRefusedLoginIsNotRetriedEveryMinute(t *testing.T) {
	f := newFixture(t)
	x, cfg := newFakeExchange(t)
	x.refuse = true
	source := &ewsMailbox{app: f.app, cfg: cfg}
	if err := source.poll(nil); !errors.Is(err, errLoginRefused) {
		t.Fatalf("got %v", err)
	}
	x.logins = 0
	b := &inbox{app: f.app, source: source}
	b.run()
	b.run()
	if x.logins != 1 {
		t.Fatalf("%d logins, which can lock the account", x.logins)
	}
	x.refuse = false
	b.retryAt = time.Now()
	b.run()
	if b.failing || !b.connected {
		t.Fatal("didn't recover")
	}
}

func TestMailSourceFromEnvironment(t *testing.T) {
	t.Setenv("IMAP_HOST", "")
	t.Setenv("EWS_URL", "")
	if loadMailSource(nil) != nil {
		t.Fatal("a mailbox without settings")
	}
	t.Setenv("IMAP_HOST", "mail.corp.local")
	if _, ok := loadMailSource(nil).(*imapMailbox); !ok {
		t.Fatal("IMAP_HOST doesn't select IMAP")
	}
	t.Setenv("EWS_URL", "https://mail.corp.local")
	if _, ok := loadMailSource(nil).(*ewsMailbox); !ok {
		t.Fatal("EWS_URL doesn't select EWS")
	}
}
