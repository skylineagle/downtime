package main

import (
	"os"
	"strings"
)

// LDAP / directory settings. Everything else (emails, reminders, approvals)
// lives in pb_hooks/*.pb.js.
type config struct {
	LDAPURL          string // ldaps://dc01.corp.local:636 (empty = directory disabled)
	LDAPBindDN       string
	LDAPBindPassword string
	LDAPBaseDN       string
	LDAPUserFilter   string // base filter for people; search terms are ANDed onto it
	LDAPCAFile       string
	LDAPSkipVerify   bool
	LDAPStartTLS     bool
	DirectoryMock    bool // dev only: fake directory instead of LDAP
}

func env(k, def string) string {
	if v := strings.TrimSpace(os.Getenv(k)); v != "" {
		return v
	}
	return def
}

func loadConfig() config {
	c := config{
		LDAPURL:          env("LDAP_URL", ""),
		LDAPBindDN:       env("LDAP_BIND_DN", ""),
		LDAPBindPassword: env("LDAP_BIND_PASSWORD", ""),
		LDAPBaseDN:       env("LDAP_BASE_DN", ""),
		LDAPUserFilter: env("LDAP_USER_FILTER",
			"(&(objectCategory=person)(objectClass=user)(mail=*)(!(userAccountControl:1.2.840.113556.1.4.803:=2)))"),
		LDAPCAFile:     env("LDAP_CA_FILE", ""),
		LDAPSkipVerify: env("LDAP_INSECURE_SKIP_VERIFY", "") == "true",
		LDAPStartTLS:   env("LDAP_STARTTLS", "") == "true",
		DirectoryMock:  env("DIRECTORY_MOCK", "") == "true",
	}
	return c
}
