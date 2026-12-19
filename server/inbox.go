package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net"
	"os"
	"regexp"
	"strings"
	"time"

	"github.com/emersion/go-imap"
	"github.com/emersion/go-imap/client"
	"github.com/emersion/go-message"
	_ "github.com/emersion/go-message/charset" // Hebrew mail is often windows-1255 or iso-8859-8
	"github.com/emersion/go-message/mail"
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	"golang.org/x/net/html"
)

// Approvers who can't open the app answer by replying to the email. This reads the mailbox
// those replies land in and stores each one for an admin, who decides what it means
// (pb_hooks/approvals.pb.js). Nothing here approves or declines, and the mailbox is opened
// read-only, so people can keep using it.

const (
	inboxEvery    = 30 * time.Second
	inboxLookback = 14 * 24 * time.Hour // what a fresh start looks through; stored replies are skipped
	inboxMaxBytes = 25 << 20
	replyMaxRunes = 4000
)

type inboxConfig struct {
	Host, Port, User, Password, Folder string
	Security                           string // tls | starttls | none
	CAFile                             string
	SkipVerify                         bool
}

func loadInboxConfig() inboxConfig {
	c := inboxConfig{
		Host: env("IMAP_HOST", ""), User: env("IMAP_USER", ""), Password: os.Getenv("IMAP_PASSWORD"),
		Folder: env("IMAP_FOLDER", "INBOX"), Security: strings.ToLower(env("IMAP_SECURITY", "tls")),
		CAFile: env("IMAP_CA_FILE", ""), SkipVerify: env("IMAP_INSECURE_SKIP_VERIFY", "") == "true",
	}
	def := "993"
	if c.Security != "tls" {
		def = "143"
	}
	c.Port = env("IMAP_PORT", def)
	return c
}

type inbox struct {
	app      core.App
	cfg      inboxConfig
	validity uint32
	lastUID  uint32
}

func registerInbox(app core.App, cfg inboxConfig) {
	if cfg.Host == "" {
		return
	}
	ctx, cancel := context.WithCancel(context.Background())
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		go (&inbox{app: e.App, cfg: cfg}).run(ctx)
		return e.Next()
	})
	app.OnTerminate().BindFunc(func(e *core.TerminateEvent) error { cancel(); return e.Next() })
}

func (b *inbox) run(ctx context.Context) {
	tick := time.NewTicker(inboxEvery)
	defer tick.Stop()
	failing := false
	for {
		// Say it once when it breaks and once when it works again, not every half minute.
		if err := b.poll(); err != nil {
			if !failing {
				b.app.Logger().Error("reading email replies failed", "host", b.cfg.Host, "error", err.Error())
			}
			failing = true
		} else if failing {
			b.app.Logger().Info("reading email replies works again", "host", b.cfg.Host)
			failing = false
		}
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		}
	}
}

func (b *inbox) connect() (*client.Client, error) {
	addr := net.JoinHostPort(b.cfg.Host, b.cfg.Port)
	tc := &tls.Config{ServerName: b.cfg.Host, InsecureSkipVerify: b.cfg.SkipVerify}
	if b.cfg.CAFile != "" {
		pem, err := os.ReadFile(b.cfg.CAFile)
		if err != nil {
			return nil, err
		}
		tc.RootCAs = x509.NewCertPool()
		if !tc.RootCAs.AppendCertsFromPEM(pem) {
			return nil, errors.New("IMAP_CA_FILE holds no certificate")
		}
	}
	dialer := &net.Dialer{Timeout: 15 * time.Second}
	var c *client.Client
	var err error
	switch b.cfg.Security {
	case "tls":
		c, err = client.DialWithDialerTLS(dialer, addr, tc)
	case "starttls", "none":
		c, err = client.DialWithDialer(dialer, addr)
	default:
		return nil, fmt.Errorf("IMAP_SECURITY must be tls, starttls or none, not %q", b.cfg.Security)
	}
	if err != nil {
		return nil, err
	}
	c.Timeout = 60 * time.Second
	if b.cfg.Security == "starttls" {
		err = c.StartTLS(tc)
	}
	if err == nil {
		err = c.Login(b.cfg.User, b.cfg.Password)
	}
	if err != nil {
		_ = c.Terminate()
		return nil, err
	}
	return c, nil
}

// poll stores every reply that arrived since the last one.
func (b *inbox) poll() error {
	c, err := b.connect()
	if err != nil {
		return err
	}
	defer c.Logout()
	box, err := c.Select(b.cfg.Folder, true)
	if err != nil {
		return err
	}
	if box.UidValidity != b.validity {
		b.validity, b.lastUID = box.UidValidity, 0
	}
	what := imap.NewSearchCriteria()
	if b.lastUID == 0 {
		what.Since = time.Now().Add(-inboxLookback)
	} else {
		what.Uid = new(imap.SeqSet)
		what.Uid.AddRange(b.lastUID+1, 0)
	}
	uids, err := c.UidSearch(what)
	if err != nil {
		return err
	}
	for _, uid := range sortedUIDs(uids) {
		if uid <= b.lastUID { // "n:*" always includes the newest message
			continue
		}
		raw, err := fetchMessage(c, uid)
		if err != nil {
			return err
		}
		if raw != nil {
			if err := ingestMail(b.app, raw); err != nil {
				return err // try this one again next time
			}
		}
		b.lastUID = uid
	}
	return nil
}

func sortedUIDs(uids []uint32) []uint32 {
	for i := 1; i < len(uids); i++ {
		for j := i; j > 0 && uids[j] < uids[j-1]; j-- {
			uids[j], uids[j-1] = uids[j-1], uids[j]
		}
	}
	return uids
}

// fetchMessage returns nil for a message that is gone or too large to be an answer.
func fetchMessage(c *client.Client, uid uint32) ([]byte, error) {
	set := new(imap.SeqSet)
	set.AddNum(uid)
	one := func(items ...imap.FetchItem) (*imap.Message, error) {
		ch := make(chan *imap.Message, 4)
		if err := c.UidFetch(set, items, ch); err != nil {
			return nil, err
		}
		return <-ch, nil
	}
	m, err := one(imap.FetchRFC822Size)
	if err != nil || m == nil || m.Size > inboxMaxBytes {
		return nil, err
	}
	section := &imap.BodySectionName{Peek: true}
	if m, err = one(section.FetchItem()); err != nil || m == nil {
		return nil, err
	}
	body := m.GetBody(section)
	if body == nil {
		return nil, nil
	}
	return io.ReadAll(body)
}

// ---------------------------------------------------------------- one message

type incoming struct {
	ID, From, Subject, Text string
	Refs                    string // In-Reply-To and References
	Raw                     string // the whole text, quoted history included
	Date                    time.Time
	Auto                    bool // out of office, bounce, list mail
}

func parseMail(raw []byte) (*incoming, error) {
	r, err := mail.CreateReader(bytes.NewReader(raw))
	if err != nil && !message.IsUnknownCharset(err) {
		return nil, err
	}
	defer r.Close()
	h := r.Header
	in := &incoming{ID: strings.TrimSpace(h.Get("Message-Id")), Refs: h.Get("In-Reply-To") + " " + h.Get("References")}
	if in.ID == "" {
		sum := sha256.Sum256(raw)
		in.ID = "sha256:" + hex.EncodeToString(sum[:])
	}
	in.Subject, _ = h.Subject()
	if from, _ := h.AddressList("From"); len(from) > 0 {
		in.From = strings.ToLower(from[0].Address)
	}
	if in.Date, _ = h.Date(); in.Date.IsZero() || in.Date.After(time.Now()) {
		in.Date = time.Now()
	}
	kind, _, _ := h.ContentType()
	auto := strings.ToLower(strings.TrimSpace(h.Get("Auto-Submitted")))
	prec := strings.ToLower(strings.TrimSpace(h.Get("Precedence")))
	in.Auto = auto != "" && auto != "no" || h.Get("X-Autoreply") != "" || h.Get("X-Autorespond") != "" ||
		prec == "bulk" || prec == "junk" || prec == "list" || prec == "auto_reply" || kind == "multipart/report"

	var plain, rich string
	var files []string
	for {
		p, err := r.NextPart()
		if err == io.EOF {
			break
		}
		if err != nil && !message.IsUnknownCharset(err) {
			break // keep what could be read; an admin still sees that they answered
		}
		switch ph := p.Header.(type) {
		case *mail.InlineHeader:
			t, _, _ := ph.ContentType()
			if t != "text/plain" && t != "text/html" {
				continue
			}
			body, _ := io.ReadAll(p.Body)
			if t == "text/plain" {
				plain += string(body)
			} else {
				rich += string(body)
			}
		case *mail.AttachmentHeader:
			// A signed form may be the answer, so say that it is there. Signature logos aren't.
			if name, _ := ph.Filename(); name != "" && ph.Get("Content-Id") == "" {
				files = append(files, "📎 "+name)
			}
		}
	}
	if strings.TrimSpace(plain) == "" {
		plain = htmlText(rich)
	}
	in.Raw = plain + "\n" + rich
	in.Text = strings.TrimSpace(clip(answerOnly(plain), replyMaxRunes) + "\n" + strings.Join(files, "\n"))
	return in, nil
}

func clip(s string, n int) string {
	if r := []rune(s); len(r) > n {
		return string(r[:n]) + "…"
	}
	return s
}

func htmlText(s string) string {
	var out strings.Builder
	z := html.NewTokenizer(strings.NewReader(s))
	skip := ""
	for {
		switch z.Next() {
		case html.ErrorToken:
			return out.String()
		case html.TextToken:
			if skip == "" {
				out.WriteString(strings.Join(strings.FieldsFunc(" "+string(z.Text())+" ", func(r rune) bool { return r == '\n' || r == '\r' }), " "))
			}
		case html.StartTagToken, html.SelfClosingTagToken:
			switch name, _ := z.TagName(); string(name) {
			case "style", "script", "title":
				skip = string(name)
			case "br", "p", "div", "tr", "li", "h1", "h2", "h3":
				out.WriteByte('\n')
			case "hr", "blockquote": // where mail programs start the quoted message
				out.WriteString("\n__________\n")
			}
		case html.EndTagToken:
			if name, _ := z.TagName(); string(name) == skip {
				skip = ""
			}
		}
	}
}

var (
	approveLink = regexp.MustCompile(`/approve/([A-Za-z0-9]{20,})`)
	replyKey    = regexp.MustCompile(`<dt\.([A-Za-z0-9]{24})\.`)
	// Where the message being answered starts, in the words of Gmail, Outlook and Apple Mail.
	quoteStart = regexp.MustCompile(`(?mi)^[\s\x{200e}\x{200f}\x{202a}-\x{202e}]*(?:` +
		`On [^\n]{5,250}(?:\n[^\n]{0,200})?wrote:` +
		`|בתאריך [^\n]{5,250}(?:\n[^\n]{0,200})?:[\s\x{202c}]*$` +
		`|-{2,} ?(?:Original Message|Forwarded message|הודעה מקורית)` +
		`|_{10,}[ \t]*$` +
		`|\*?(?:From|מאת):[^\n]+\n(?:[^\n]*\n){0,2}?\s*\*?(?:Sent|Date|To|נשלח|תאריך|אל):)`)
	blankLines = regexp.MustCompile(`\n\s*\n\s*\n+`)
)

// answerOnly drops the quoted request, so the card shows what the person wrote. When nothing
// is written above the quote (they answered below or inside it), the rest is kept.
func answerOnly(s string) string {
	s = strings.ReplaceAll(s, "\r\n", "\n")
	if at := quoteStart.FindStringIndex(s); at != nil {
		if above := tidy(s[:at[0]]); above != "" {
			return above
		}
		s = s[at[1]:]
	}
	return tidy(s)
}

func tidy(s string) string {
	var keep []string
	for _, line := range strings.Split(s, "\n") {
		if !strings.HasPrefix(strings.TrimSpace(line), ">") {
			keep = append(keep, strings.TrimRight(strings.ReplaceAll(line, "\u00a0", " "), " \t"))
		}
	}
	s = blankLines.ReplaceAllString(strings.Join(keep, "\n"), "\n\n")
	// The quoted button holds a working approval link. It isn't for admins to see or store.
	return strings.TrimSpace(approveLink.ReplaceAllString(s, "/approve/…"))
}

// ingestMail stores a message as a reply when it answers an approval request. Anything else is
// left for whoever reads the mailbox. An error means the database failed, not the message.
func ingestMail(app core.App, raw []byte) error {
	in, err := parseMail(raw)
	if err != nil {
		app.Logger().Warn("email skipped: unreadable", "error", err.Error())
		return nil
	}
	if in.Auto {
		app.Logger().Info("email skipped: automatic message", "from", in.From, "subject", in.Subject)
		return nil
	}
	col, err := app.FindCollectionByNameOrId("mail_replies")
	if err != nil {
		return err
	}
	id := clip(in.ID, 900)
	if n, err := app.CountRecords(col, dbx.HashExp{"message_id": id}); err != nil || n > 0 {
		return err
	}
	p, outdated, err := matchReply(app, in)
	if err != nil {
		return err
	}
	if p == nil {
		app.Logger().Warn("email skipped: no open approval request fits it", "from", in.From, "subject", in.Subject)
		return nil
	}
	r := core.NewRecord(col)
	r.Set("downtime", p.GetString("downtime"))
	r.Set("participant", p.Id)
	r.Set("from_email", clip(in.From, 319))
	r.Set("subject", clip(in.Subject, 499))
	r.Set("text", in.Text)
	r.Set("outdated", outdated)
	r.Set("received_at", in.Date)
	r.Set("message_id", id)
	return app.Save(r)
}

// matchReply finds the approver a message answers for: by the id of the email it replies to,
// by the approval link it quotes, or by who sent it when that leaves one request. Some mail
// servers rewrite ids, and some programs don't quote, so no single sign is enough.
func matchReply(app core.App, in *incoming) (p *core.Record, outdated bool, err error) {
	find := func(filter string, params dbx.Params) ([]*core.Record, error) {
		return app.FindRecordsByFilter("downtime_participants", "kind = 'approve' && ("+filter+")"+
			" && downtime.status != 'draft' && downtime.status != 'finished' && downtime.status != 'cancelled'", "", 0, 0, params)
	}
	keys := replyKey.FindAllStringSubmatch(in.Refs, -1)
	for i := len(keys) - 1; i >= 0; i-- { // References lists the newest last
		if ps, err := find("reply_key = {:k}", dbx.Params{"k": keys[i][1]}); err != nil || len(ps) > 0 {
			return first(ps), false, err
		}
	}
	for _, m := range approveLink.FindAllStringSubmatch(in.Raw, -1) {
		sum := sha256.Sum256([]byte(m[1]))
		if ps, err := find("token_hash = {:h}", dbx.Params{"h": hex.EncodeToString(sum[:])}); err != nil || len(ps) > 0 {
			return first(ps), false, err
		}
	}
	// It answers one of our emails, but not the latest request: the downtime moved since.
	outdated = len(keys) > 0
	if in.From == "" {
		return nil, false, nil
	}
	ps, err := find("user.email:lower = {:e}", dbx.Params{"e": in.From})
	if err != nil {
		return nil, false, err
	}
	if errs := app.ExpandRecords(ps, []string{"downtime"}, nil); len(errs) > 0 {
		return nil, false, fmt.Errorf("expand downtimes: %v", errs)
	}
	var named, pending []*core.Record
	for _, c := range ps {
		if d := c.ExpandedOne("downtime"); d != nil && strings.Contains(in.Subject, d.GetString("name")) {
			named = append(named, c)
		}
		if c.GetString("state") == "pending" {
			pending = append(pending, c)
		}
	}
	if len(named) == 1 {
		return named[0], outdated, nil
	}
	if len(named) == 0 && len(pending) == 1 {
		return pending[0], outdated, nil
	}
	return nil, false, nil
}

func first(ps []*core.Record) *core.Record {
	if len(ps) == 0 {
		return nil
	}
	return ps[0]
}
