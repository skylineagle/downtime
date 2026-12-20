package main

import (
	"fmt"
	"io"
	"net"
	"os"
	"strings"
	"time"

	"github.com/emersion/go-imap"
	"github.com/emersion/go-imap/client"
)

type imapConfig struct {
	Host, Port, User, Password, Folder string
	Security                           string // tls | starttls | none
	CAFile                             string
	SkipVerify                         bool
}

func loadIMAPConfig() imapConfig {
	c := imapConfig{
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

type imapMailbox struct {
	cfg      imapConfig
	validity uint32
	lastUID  uint32
}

func (b *imapMailbox) name() string { return b.cfg.Host }

func (b *imapMailbox) connect() (*client.Client, error) {
	addr := net.JoinHostPort(b.cfg.Host, b.cfg.Port)
	tc, err := mailTLS(b.cfg.Host, "IMAP_CA_FILE", b.cfg.CAFile, b.cfg.SkipVerify)
	if err != nil {
		return nil, err
	}
	dialer := &net.Dialer{Timeout: 15 * time.Second}
	var c *client.Client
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

func (b *imapMailbox) poll(store func(raw []byte) error) error {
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
			if err := store(raw); err != nil {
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

func (b *imapMailbox) check(passed func(step string)) error {
	c, err := b.connect()
	if err != nil {
		return err
	}
	defer c.Logout()
	passed("Signed in to " + net.JoinHostPort(b.cfg.Host, b.cfg.Port) + " as " + b.cfg.User)
	box, err := c.Select(b.cfg.Folder, true)
	if err != nil {
		return err
	}
	passed(fmt.Sprintf("Opened %s: %d messages", b.cfg.Folder, box.Messages))
	return nil
}
