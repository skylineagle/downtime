package main

import (
	"io"
	"log"
	"net"
	"strings"
	"testing"
	"time"

	"github.com/emersion/go-imap/backend/memory"
	"github.com/emersion/go-imap/server"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/hook"
)

func TestAnswerOnly(t *testing.T) {
	for name, c := range map[string][2]string{
		"gmail":          {"Yes, fine.\n\nOn Sat, Dec 19, 2026 at 2:00 PM Downtime <d@corp.local>\nwrote:\n> Approve?", "Yes, fine."},
		"gmail hebrew":   {"מאשר\n\n\u202bבתאריך יום ו׳, 19 בדצמ׳ 2026 ב-12:00 מאת \u202aDowntime\u202c\u200f <\u202ad@corp.local\u202c\u200f>:\u202c\n> נדרש אישור", "מאשר"},
		"outlook":        {"No, month end.\r\n\r\nFrom: Downtime <d@corp.local>\r\nSent: Saturday\r\nTo: Me\r\nSubject: Approval", "No, month end."},
		"outlook hebrew": {"לא מתאים\n\nמאת: Downtime\nנשלח: שבת\nאל: אני", "לא מתאים"},
		"separator":      {"OK\n________________________________\nFrom: x", "OK"},
		"below quote":    {"On Sat, Dec 19, 2026 Downtime <d@corp.local> wrote:\n> Approve?\n\nYes, below.", "Yes, below."},
		"not a quote":    {"From: our side it is fine.\nOn Sunday I am away.", "From: our side it is fine.\nOn Sunday I am away."},
		"link":           {"ok http://x/approve/abcdefghijklmnopqrstuvwxyz", "ok http://x/approve/…"},
	} {
		if got := answerOnly(c[0]); got != c[1] {
			t.Errorf("%s: got %q, want %q", name, got, c[1])
		}
	}
}

func TestParseMailEncodings(t *testing.T) {
	in, err := parseMail([]byte("From: A <A@Vendor.example>\r\nMessage-ID: <1@v>\r\nContent-Type: text/html; charset=windows-1255\r\n\r\n" +
		"<style>p{color:red}</style><p>\xee\xe0\xf9\xf8</p><blockquote>old request</blockquote>"))
	if err != nil || in.Text != "מאשר" || in.From != "a@vendor.example" {
		t.Fatalf("got %+v, %v", in, err)
	}
	for _, h := range []string{"Auto-Submitted: auto-replied", "Precedence: bulk", "Content-Type: multipart/report; boundary=x"} {
		if in, err := parseMail([]byte("From: a@v\r\n" + h + "\r\n\r\naway")); err != nil || !in.Auto {
			t.Errorf("%s: not seen as automatic (%v)", h, err)
		}
	}
}

type replyFixture struct {
	*fixture
	ids []string // Message-IDs of the emails we sent
	to  []string
	b   *inbox
	box *imapMailbox
	mb  *memory.Mailbox
}

// A real IMAP server on a local port, and mail ids captured as they are sent.
func newReplyFixture(t *testing.T) *replyFixture {
	t.Setenv("IMAP_HOST", "127.0.0.1")
	t.Setenv("REPLY_TO", "answers@corp.local")
	f := &replyFixture{fixture: newFixture(t)}
	f.app.OnMailerSend().Bind(&hook.Handler[*core.MailerEvent]{Func: func(e *core.MailerEvent) error {
		if id := e.Message.Headers["Message-ID"]; id != "" {
			f.ids = append(f.ids, id)
			f.to = append(f.to, e.Message.Headers["Reply-To"])
			if strings.Contains(e.Message.HTML, "/approve/") && !strings.Contains(e.Message.HTML, "להשיב למייל") {
				t.Error("the approval email doesn't say that replying works")
			}
		}
		return e.Next()
	}, Priority: -1})

	be := memory.New()
	u, err := be.Login(nil, "username", "password")
	if err != nil {
		t.Fatal(err)
	}
	box, _ := u.GetMailbox("INBOX")
	f.mb = box.(*memory.Mailbox)
	f.mb.Messages = nil
	srv := server.New(be)
	srv.AllowInsecureAuth = true
	srv.ErrorLog = log.New(io.Discard, "", 0)
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	go srv.Serve(l)
	t.Cleanup(func() { srv.Close() })
	_, port, _ := net.SplitHostPort(l.Addr().String())
	f.box = &imapMailbox{cfg: imapConfig{Host: "127.0.0.1", Port: port, User: "username", Password: "password", Folder: "INBOX", Security: "none"}}
	f.b = &inbox{app: f.app, source: f.box}
	return f
}

func (f *replyFixture) receive(id, from, subject, refs, body string) {
	f.t.Helper()
	raw := "From: " + from + "\r\nTo: answers@corp.local\r\nSubject: " + subject + "\r\nMessage-ID: " + id + "\r\nIn-Reply-To: " + refs +
		"\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n" + body
	if err := f.mb.CreateMessage(nil, time.Now(), strings.NewReader(raw)); err != nil {
		f.t.Fatal(err)
	}
	if err := f.b.poll(); err != nil {
		f.t.Fatal(err)
	}
}

func (f *replyFixture) replies() []*core.Record {
	f.t.Helper()
	rs, err := f.app.FindRecordsByFilter("mail_replies", "id != ''", "created", 0, 0)
	if err != nil {
		f.t.Fatal(err)
	}
	return rs
}

func (f *replyFixture) handle(r *core.Record, token, action string, want int) {
	f.t.Helper()
	if code, out := f.call("POST", "/api/replies/"+r.Id+"/handle", token, `{"action":"`+action+`"}`); code != want {
		f.t.Fatalf("%s: got %d %v, want %d", action, code, out, want)
	}
}

func TestEmailReplyReachesAdmins(t *testing.T) {
	f := newReplyFixture(t)
	d := f.downtime(time.Now().Add(48*time.Hour), "pending")
	u, userToken := f.user("vendor@outside.example", "user")
	p := f.approver(d, u)
	if code, _ := f.call("POST", "/api/downtimes/"+d.Id+"/resend", f.admin, `{}`); code != 200 || len(f.ids) != 1 {
		t.Fatalf("resend: %d, ids %v", code, f.ids)
	}
	if f.to[0] != "answers@corp.local" {
		t.Fatalf("Reply-To is %q", f.to[0])
	}

	// Answered from another address; the id still finds the request. Nothing is decided yet.
	f.receive("<r1@v>", "boss@outside.example", "Re: x", f.ids[0], "No, month end.\r\n\r\nOn Sat, Dec 19, 2026 Downtime <d@c> wrote:\r\n> Approve?")
	rs := f.replies()
	if len(rs) != 1 || rs[0].GetString("participant") != p.Id || rs[0].GetString("text") != "No, month end." || rs[0].GetBool("outdated") {
		t.Fatalf("replies: %v", rs)
	}
	if f.reload(p).GetString("state") != "pending" {
		t.Fatal("an email must not decide anything by itself")
	}
	if err := f.b.poll(); err != nil || len(f.replies()) != 1 {
		t.Fatal("read twice")
	}
	f.box.lastUID = 0 // a restart looks at old mail again
	if err := f.b.poll(); err != nil || len(f.replies()) != 1 {
		t.Fatal("stored twice after a restart")
	}

	// Only admins can see or handle it.
	list := "/api/collections/mail_replies/records"
	if _, out := f.call("GET", list, userToken, ""); out["totalItems"] != float64(0) {
		t.Fatalf("a user sees replies: %v", out)
	}
	if _, out := f.call("GET", list, "", ""); out["totalItems"] != float64(0) {
		t.Fatalf("a visitor sees replies: %v", out)
	}
	if _, out := f.call("GET", list, f.admin, ""); out["totalItems"] != float64(1) {
		t.Fatalf("the admin doesn't: %v", out)
	}
	f.handle(rs[0], userToken, "approved", 403)
	f.handle(rs[0], f.admin, "maybe", 400)

	f.handle(rs[0], f.admin, "rejected", 204)
	p = f.reload(p)
	if p.GetString("state") != "rejected" || p.GetString("via") != "manual" || p.GetString("reason") != "No, month end." || p.GetString("recorded_by") == "" {
		t.Fatalf("decline not recorded: %v", p)
	}
	if f.reload(d).GetString("status") != "attention" || !has(f.events(d), "recorded_how") {
		t.Fatal("the downtime doesn't show the decline")
	}
	f.handle(rs[0], f.admin, "approved", 400)
	f.handle(rs[0], f.admin, "reopen", 204)
	if f.reload(p).GetString("state") != "pending" || f.reload(rs[0]).GetString("handled") != "" {
		t.Fatal("undo didn't bring the reply back")
	}

	// A second email the admin hasn't seen stays when the first is handled.
	f.receive("<r2@v>", "vendor@outside.example", "Re: x", f.ids[0], "Yes after all")
	f.handle(rs[0], f.admin, "dismissed", 204)
	rs = f.replies()
	if rs[1].GetString("handled") != "" || f.reload(p).GetString("state") != "pending" {
		t.Fatal("dismissing one reply touched the next")
	}
	f.handle(rs[1], f.admin, "approved", 204)
	if f.reload(d).GetString("status") != "approved" {
		t.Fatal("the approval didn't count")
	}
}

func TestEmailReplyTellsTheCreator(t *testing.T) {
	f := newReplyFixture(t)
	var told []string
	f.app.OnMailerSend().Bind(&hook.Handler[*core.MailerEvent]{Func: func(e *core.MailerEvent) error {
		if strings.Contains(e.Message.Subject, "vendor@outside.example") {
			told = append(told, e.Message.To[0].Address)
			if !strings.Contains(e.Message.HTML, "not that night") {
				t.Error("the notice doesn't quote the reply")
			}
		}
		return e.Next()
	}, Priority: -2})
	creator, _ := f.user("planner@corp.local", "admin")
	contact, _ := f.user("contact@corp.local", "admin")
	d := f.downtime(time.Now().Add(48*time.Hour), "pending")
	d.Set("creator", creator.Id)
	d.Set("contact", contact.Id)
	f.save(d)
	u, _ := f.user("vendor@outside.example", "user")
	f.approver(d, u)

	f.receive("<t1@v>", "vendor@outside.example", "Re:", "<none>", "not that night")
	if len(told) != 1 || told[0] != "planner@corp.local" {
		t.Fatalf("told %v, want only the creator", told)
	}
	// A creator who can't open the card any more: every admin hears about it.
	creator.Set("role", "viewer")
	f.save(creator)
	told = nil
	f.receive("<t2@v>", "vendor@outside.example", "Re:", "<none>", "not that night either")
	if len(told) != 2 || has(told, "planner@corp.local") {
		t.Fatalf("told %v, want the two admins", told)
	}
}

func TestInboxCronJob(t *testing.T) {
	f := newReplyFixture(t)
	find := func() bool {
		for _, j := range f.app.Cron().Jobs() {
			if j.Id() == "mail_replies" {
				return true
			}
		}
		return false
	}
	t.Setenv("IMAP_HOST", "")
	registerInbox(f.app, loadMailSource(f.app))
	if find() {
		t.Fatal("the job runs without a mailbox")
	}
	registerInbox(f.app, f.box)
	if !find() {
		t.Fatal("no mail_replies job")
	}
	d := f.downtime(time.Now().Add(48*time.Hour), "pending")
	u, _ := f.user("vendor@outside.example", "user")
	f.approver(d, u)
	raw := "From: vendor@outside.example\r\nMessage-ID: <c@v>\r\n\r\nyes"
	if err := f.mb.CreateMessage(nil, time.Now(), strings.NewReader(raw)); err != nil {
		t.Fatal(err)
	}
	for _, j := range f.app.Cron().Jobs() {
		if j.Id() == "mail_replies" {
			j.Run()
		}
	}
	if n := len(f.replies()); n != 1 {
		t.Fatalf("%d replies after the job ran", n)
	}
}

func TestEmailReplyMatching(t *testing.T) {
	f := newReplyFixture(t)
	d := f.downtime(time.Now().Add(48*time.Hour), "pending")
	u, _ := f.user("vendor@outside.example", "user")
	p := f.approver(d, u)
	f.call("POST", "/api/downtimes/"+d.Id+"/resend", f.admin, `{}`)

	// Strangers and automatic mail are left in the mailbox.
	f.receive("<a@v>", "stranger@x.example", "hi", "<none>", "approve me")
	f.receive("<b@v>", "vendor@outside.example", "Away\r\nAuto-Submitted: auto-replied", f.ids[0], "I am away")
	if n := len(f.replies()); n != 0 {
		t.Fatalf("%d replies stored", n)
	}
	// No ids at all: the sender has one open request.
	f.receive("<c@v>", "Vendor@Outside.example", "about it", "<none>", "ok")
	if rs := f.replies(); len(rs) != 1 || rs[0].GetString("participant") != p.Id {
		t.Fatalf("replies: %v", rs)
	}
	// Two open requests: the subject decides, and without it nothing is guessed.
	d2 := f.downtime(time.Now().Add(72*time.Hour), "pending")
	d2.Set("name", "Storage firmware")
	f.save(d2)
	p2 := f.approver(d2, u)
	f.receive("<d@v>", "vendor@outside.example", "about it", "<none>", "ok")
	f.receive("<e@v>", "vendor@outside.example", "Re: Storage firmware", "<none>", "ok")
	if rs := f.replies(); len(rs) != 2 || rs[1].GetString("participant") != p2.Id {
		t.Fatalf("replies: %v", rs)
	}

	// Moving the downtime retires waiting replies, and marks later answers to the old request.
	old := f.ids[0]
	start := time.Now().Add(96 * time.Hour).UTC()
	body := `{"start":"` + start.Format(time.RFC3339) + `","end":"` + start.Add(time.Hour).Format(time.RFC3339) + `"}`
	if code, out := f.call("POST", "/api/downtimes/"+d.Id+"/reschedule", f.admin, body); code != 200 {
		t.Fatal(out)
	}
	if got := f.replies()[0].GetString("handled"); got != "superseded" {
		t.Fatalf("handled = %q", got)
	}
	f.receive("<f@v>", "vendor@outside.example", "Re: Core switch upgrade", old, "yes")
	if rs := f.replies(); len(rs) != 3 || rs[2].GetString("participant") != p.Id || !rs[2].GetBool("outdated") {
		t.Fatalf("replies: %v", rs)
	}
	f.receive("<g@v>", "vendor@outside.example", "Re:", f.ids[len(f.ids)-1], "yes to the new one")
	if rs := f.replies(); len(rs) != 4 || rs[3].GetBool("outdated") {
		t.Fatalf("replies: %v", rs)
	}
}
