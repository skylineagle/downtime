package main

import (
	"crypto/tls"
	"crypto/x509"
	"errors"
	"fmt"
	"os"
	"strings"
	"time"

	"github.com/go-ldap/ldap/v3"
)

// Person is a directory (AD) entry suitable for autocomplete.
type Person struct {
	Name       string `json:"name"`
	Email      string `json:"email"`
	Username   string `json:"username,omitempty"`
	Department string `json:"department,omitempty"`
	Title      string `json:"title,omitempty"`
	Photo      []byte `json:"-"`
}

type directory interface {
	Enabled() bool
	Search(q string, limit int) ([]Person, error)
	FindByEmail(email string) (*Person, error)
	// Authenticate verifies AD credentials (sAMAccountName, UPN or email).
	Authenticate(login, password string) (*Person, error)
	groupDirectory
}

var errInvalidCredentials = errors.New("invalid credentials")

func newDirectory(c config) directory {
	if c.DirectoryMock {
		return mockDirectory{}
	}
	return &ldapDirectory{c: c}
}

// ---------------------------------------------------------------- LDAP

type ldapDirectory struct{ c config }

const photoAttr = "thumbnailPhoto"

var personAttrs = []string{"displayName", "cn", "mail", "sAMAccountName", "department", "title"}

func (d *ldapDirectory) Enabled() bool { return d.c.LDAPURL != "" }

func (d *ldapDirectory) dial() (*ldap.Conn, error) {
	tlsCfg := &tls.Config{InsecureSkipVerify: d.c.LDAPSkipVerify} //nolint:gosec // opt-in via env
	if d.c.LDAPCAFile != "" {
		pem, err := os.ReadFile(d.c.LDAPCAFile)
		if err != nil {
			return nil, fmt.Errorf("read LDAP CA: %w", err)
		}
		pool := x509.NewCertPool()
		pool.AppendCertsFromPEM(pem)
		tlsCfg.RootCAs = pool
	}
	conn, err := ldap.DialURL(d.c.LDAPURL, ldap.DialWithTLSConfig(tlsCfg))
	if err != nil {
		return nil, err
	}
	conn.SetTimeout(10 * time.Second)
	if d.c.LDAPStartTLS {
		if err := conn.StartTLS(tlsCfg); err != nil {
			conn.Close()
			return nil, err
		}
	}
	return conn, nil
}

func (d *ldapDirectory) serviceConn() (*ldap.Conn, error) {
	conn, err := d.dial()
	if err != nil {
		return nil, err
	}
	if err := conn.Bind(d.c.LDAPBindDN, d.c.LDAPBindPassword); err != nil {
		conn.Close()
		return nil, fmt.Errorf("service bind: %w", err)
	}
	return conn, nil
}

func entryToPerson(e *ldap.Entry) Person {
	name := e.GetAttributeValue("displayName")
	if name == "" {
		name = e.GetAttributeValue("cn")
	}
	return Person{
		Name:       name,
		Email:      strings.ToLower(e.GetAttributeValue("mail")),
		Username:   e.GetAttributeValue("sAMAccountName"),
		Department: e.GetAttributeValue("department"),
		Title:      e.GetAttributeValue("title"),
	}
}

func (d *ldapDirectory) Search(q string, limit int) ([]Person, error) {
	if !d.Enabled() {
		return nil, nil
	}
	q = ldap.EscapeFilter(strings.TrimSpace(q))
	if len(q) < 2 {
		return nil, nil
	}
	filter := fmt.Sprintf("(&%s(|(displayName=*%s*)(mail=%s*)(sAMAccountName=%s*)(givenName=%s*)(sn=%s*)))",
		d.c.LDAPUserFilter, q, q, q, q, q)
	return d.searchPeople(filter, limit)
}

func (d *ldapDirectory) FindByEmail(email string) (*Person, error) {
	if !d.Enabled() {
		return nil, nil
	}
	filter := fmt.Sprintf("(&%s(mail=%s))", d.c.LDAPUserFilter, ldap.EscapeFilter(email))
	people, err := d.searchPeople(filter, 2)
	if err != nil || len(people) != 1 {
		return nil, err
	}
	return &people[0], nil
}

func (d *ldapDirectory) searchPeople(filter string, limit int) ([]Person, error) {
	conn, err := d.serviceConn()
	if err != nil {
		return nil, err
	}
	defer conn.Close()

	res, err := conn.Search(ldap.NewSearchRequest(d.c.LDAPBaseDN, ldap.ScopeWholeSubtree, ldap.NeverDerefAliases,
		limit, 10, false, filter, personAttrs, nil))
	if err != nil && !ldap.IsErrorWithCode(err, ldap.LDAPResultSizeLimitExceeded) {
		return nil, err
	}
	out := make([]Person, 0, len(res.Entries))
	for _, e := range res.Entries {
		out = append(out, entryToPerson(e))
	}
	return out, nil
}

func (d *ldapDirectory) Authenticate(login, password string) (*Person, error) {
	if !d.Enabled() {
		return nil, errors.New("AD login is not configured")
	}
	login = strings.TrimSpace(login)
	if login == "" || password == "" { // empty password = anonymous bind, never allow
		return nil, errInvalidCredentials
	}
	if i := strings.Index(login, `\`); i >= 0 { // DOMAIN\user
		login = login[i+1:]
	}
	conn, err := d.serviceConn()
	if err != nil {
		return nil, err
	}
	defer conn.Close()

	esc := ldap.EscapeFilter(login)
	filter := fmt.Sprintf("(&%s(|(sAMAccountName=%s)(userPrincipalName=%s)(mail=%s)))", d.c.LDAPUserFilter, esc, esc, esc)
	res, err := conn.Search(ldap.NewSearchRequest(d.c.LDAPBaseDN, ldap.ScopeWholeSubtree, ldap.NeverDerefAliases,
		2, 10, false, filter, append([]string{photoAttr}, personAttrs...), nil))
	if err != nil {
		return nil, err
	}
	if len(res.Entries) != 1 {
		return nil, errInvalidCredentials
	}
	entry := res.Entries[0]
	if err := conn.Bind(entry.DN, password); err != nil {
		return nil, errInvalidCredentials
	}
	p := entryToPerson(entry)
	p.Photo = entry.GetRawAttributeValue(photoAttr)
	return &p, nil
}

// ---------------------------------------------------------------- mock (dev)

type mockDirectory struct{}

var mockPeople = []Person{
	{Name: "Dana Levi", Email: "dana.levi@corp.local", Username: "dlevi", Department: "Network", Title: "Network Engineer"},
	{Name: "Omer Katz", Email: "omer.katz@corp.local", Username: "okatz", Department: "Infrastructure", Title: "DBA"},
	{Name: "Noa Peretz", Email: "noa.peretz@corp.local", Username: "nperetz", Department: "Control Room", Title: "Shift Lead"},
	{Name: "Yossi Mizrahi", Email: "yossi.mizrahi@corp.local", Username: "ymizrahi", Department: "Sites", Title: "Site Manager"},
	{Name: "Maya Cohen", Email: "maya.cohen@corp.local", Username: "mcohen", Department: "Security", Title: "SOC Analyst"},
	{Name: "Avi Friedman", Email: "avi.friedman@corp.local", Username: "afriedman", Department: "Radio", Title: "RF Engineer"},
}

func (mockDirectory) Enabled() bool { return true }

func (mockDirectory) Search(q string, limit int) ([]Person, error) {
	q = strings.ToLower(strings.TrimSpace(q))
	var out []Person
	for _, p := range mockPeople {
		if strings.Contains(strings.ToLower(p.Name), q) || strings.HasPrefix(p.Email, q) || strings.HasPrefix(p.Username, q) {
			out = append(out, p)
			if len(out) >= limit {
				break
			}
		}
	}
	return out, nil
}

func (mockDirectory) FindByEmail(email string) (*Person, error) {
	for _, p := range mockPeople {
		if strings.EqualFold(p.Email, email) {
			return &p, nil
		}
	}
	return nil, nil
}

// Mock accepts any listed user with the password "password".
func (mockDirectory) Authenticate(login, password string) (*Person, error) {
	login = strings.ToLower(strings.TrimSpace(login))
	for _, p := range mockPeople {
		if (p.Username == login || p.Email == login) && password == "password" {
			pp := p
			return &pp, nil
		}
	}
	return nil, errInvalidCredentials
}

// ---------------------------------------------------------------- groups (Outlook distribution / security groups)

// Group is an AD group that has an email address (what Outlook shows as a group).
type Group struct {
	Name  string `json:"name"`
	Email string `json:"email"`
	DN    string `json:"dn"`
}

type groupDirectory interface {
	SearchGroups(q string, limit int) ([]Group, error)
	// FindGroupByEmail matches a group's address or one of its aliases; nil when there is none.
	FindGroupByEmail(email string) (*Group, error)
	// GroupMembers returns the people in a group, including nested groups.
	GroupMembers(dn string) ([]Person, error)
}

func groupSearchFilter(q string) string {
	q = ldap.EscapeFilter(q)
	return fmt.Sprintf("(&(objectClass=group)(mail=*)(|(cn=*%s*)(displayName=*%s*)(mail=%s*)(proxyAddresses=smtp:%s*)))", q, q, q, q)
}

func groupEmailFilter(email string) string {
	email = ldap.EscapeFilter(email)
	return fmt.Sprintf("(&(objectClass=group)(mail=*)(|(mail=%s)(proxyAddresses=smtp:%s)))", email, email)
}

func (d *ldapDirectory) SearchGroups(q string, limit int) ([]Group, error) {
	if !d.Enabled() {
		return nil, nil
	}
	q = strings.TrimSpace(q)
	if len(q) < 2 {
		return nil, nil
	}
	return d.findGroups(groupSearchFilter(q), limit)
}

func (d *ldapDirectory) FindGroupByEmail(email string) (*Group, error) {
	if !d.Enabled() {
		return nil, nil
	}
	groups, err := d.findGroups(groupEmailFilter(email), 2)
	if err != nil || len(groups) != 1 {
		return nil, err
	}
	return &groups[0], nil
}

func (d *ldapDirectory) findGroups(filter string, limit int) ([]Group, error) {
	conn, err := d.serviceConn()
	if err != nil {
		return nil, err
	}
	defer conn.Close()
	res, err := conn.Search(ldap.NewSearchRequest(d.c.LDAPBaseDN, ldap.ScopeWholeSubtree, ldap.NeverDerefAliases,
		limit, 10, false, filter, []string{"cn", "displayName", "mail"}, nil))
	if err != nil && !ldap.IsErrorWithCode(err, ldap.LDAPResultSizeLimitExceeded) {
		return nil, err
	}
	out := make([]Group, 0, len(res.Entries))
	for _, e := range res.Entries {
		name := e.GetAttributeValue("displayName")
		if name == "" {
			name = e.GetAttributeValue("cn")
		}
		out = append(out, Group{Name: name, Email: strings.ToLower(e.GetAttributeValue("mail")), DN: e.DN})
	}
	return out, nil
}

func (d *ldapDirectory) GroupMembers(dn string) ([]Person, error) {
	if !d.Enabled() {
		return nil, errors.New("directory is not configured")
	}
	conn, err := d.serviceConn()
	if err != nil {
		return nil, err
	}
	defer conn.Close()
	// LDAP_MATCHING_RULE_IN_CHAIN resolves nested groups on the DC.
	filter := fmt.Sprintf("(&%s(memberOf:1.2.840.113556.1.4.1941:=%s))", d.c.LDAPUserFilter, ldap.EscapeFilter(dn))
	res, err := conn.SearchWithPaging(ldap.NewSearchRequest(d.c.LDAPBaseDN, ldap.ScopeWholeSubtree, ldap.NeverDerefAliases,
		0, 30, false, filter, personAttrs, nil), 500)
	if err != nil {
		return nil, err
	}
	out := make([]Person, 0, len(res.Entries))
	for _, e := range res.Entries {
		out = append(out, entryToPerson(e))
	}
	return out, nil
}

var mockGroups = map[Group][]int{
	{Name: "IT Infra Managers", Email: "it-infra-managers@corp.local", DN: "CN=IT Infra Managers,OU=Groups,DC=corp,DC=local"}: {1, 3},
	{Name: "Network Team", Email: "network-team@corp.local", DN: "CN=Network Team,OU=Groups,DC=corp,DC=local"}:                {0, 5},
}

func (mockDirectory) SearchGroups(q string, limit int) ([]Group, error) {
	q = strings.ToLower(strings.TrimSpace(q))
	var out []Group
	for g := range mockGroups {
		if strings.Contains(strings.ToLower(g.Name), q) || strings.HasPrefix(g.Email, q) {
			out = append(out, g)
		}
	}
	return out, nil
}

func (mockDirectory) FindGroupByEmail(email string) (*Group, error) {
	for g := range mockGroups {
		if strings.EqualFold(g.Email, email) {
			return &g, nil
		}
	}
	return nil, nil
}

func (mockDirectory) GroupMembers(dn string) ([]Person, error) {
	for g, idx := range mockGroups {
		if g.DN == dn {
			out := []Person{}
			for _, i := range idx {
				out = append(out, mockPeople[i])
			}
			return out, nil
		}
	}
	return nil, errors.New("group not found")
}
