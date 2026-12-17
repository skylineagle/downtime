//go:build devtools

// Demo data for the local dev database: `make seed` (scripts/seed-dev.sh).
//
// Only built with `-tags devtools`, so the production image has no seed code.
// It runs only with --dev, and only against this checkout's pb_data directory.
//
// Every row it creates has an id starting with "seedx", so --reset removes exactly
// those rows. Writes skip the app's hooks: no emails go out, and the cron has nothing
// to change (reminders are marked as sent, statuses are already final). The data is
// deterministic for a given day, so running it again gives the same demo set.
package main

import (
	"errors"
	"fmt"
	"math/rand/v2"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/core"
	"github.com/spf13/cobra"
)

const (
	seedPrefix   = "seedx"
	seedPassword = "password" // dev only; the mock directory uses the same
	seedTZ       = "Asia/Jerusalem"
	devAdminMail = "noa.peretz@corp.local" // the mock directory's admin (DEV_ADMIN_EMAIL overrides)
)

func registerSeedCommand(app *pocketbase.PocketBase) {
	var reset bool
	cmd := &cobra.Command{
		Use:   "seed-dev",
		Short: "Fill the local dev database with realistic demo data",
		Long: "Replaces earlier seed data with the same demo set, so running it again is safe.\n" +
			"With --reset, removes only the seeded records. Requires --dev.",
		Args:         cobra.NoArgs,
		SilenceUsage: true,
		RunE: func(*cobra.Command, []string) error {
			// go run defaults --dev to true, so require it to be passed explicitly.
			if f := app.RootCmd.PersistentFlags().Lookup("dev"); f == nil || !f.Changed {
				return errors.New("seed-dev only runs against the local dev database: pass --dev")
			}
			return seedDev(app, reset)
		},
	}
	cmd.Flags().BoolVar(&reset, "reset", false, "remove only the seeded records and stop")
	app.RootCmd.AddCommand(cmd)
}

func seedDev(app core.App, reset bool) error {
	wd, err := os.Getwd()
	if err != nil {
		return err
	}
	data, err := filepath.Abs(app.DataDir())
	if err != nil {
		return err
	}
	if data != filepath.Join(wd, "pb_data") {
		return fmt.Errorf("refusing to seed %s: only this checkout's pb_data is seeded", data)
	}
	return app.RunInTransaction(func(tx core.App) error {
		if err := clearSeeded(tx); err != nil {
			return fmt.Errorf("clear seed data: %w", err)
		}
		if reset {
			fmt.Println("Seed data removed. Everything else is untouched.")
			return nil
		}
		s := newSeeder(tx)
		if err := s.populate(); err != nil {
			return err
		}
		s.report()
		return nil
	})
}

// clearSeeded deletes rows by id prefix. Children go first; no cascades are needed.
func clearSeeded(app core.App) error {
	for _, table := range []string{"reminders_sent", "activity", "downtime_affected", "downtime_participants",
		"downtimes", "groups", "targets", "tags", "users"} {
		if _, err := app.DB().NewQuery("DELETE FROM " + table + " WHERE id LIKE '" + seedPrefix + "%'").Execute(); err != nil {
			return err
		}
	}
	return nil
}

// ---------------------------------------------------------------- people, catalog

type seedUser struct {
	key, name, email, dept, title, lang, role, source string
	seenHoursAgo                                      int // -1: never signed in
	password, disabled, approveOnly, noStartFinish    bool
}

var seedUsers = []seedUser{
	// Directory (mock) people: they sign in with the mock directory's password.
	{key: "dana", name: "Dana Levi", email: "dana.levi@corp.local", dept: "Network", title: "Network Engineer", lang: "he", role: "user", source: "directory", seenHoursAgo: 2},
	{key: "omer", name: "Omer Katz", email: "omer.katz@corp.local", dept: "Infrastructure", title: "DBA", lang: "he", role: "user", source: "directory", seenHoursAgo: 30},
	{key: "yossi", name: "Yossi Mizrahi", email: "yossi.mizrahi@corp.local", dept: "Sites", title: "Site Manager", lang: "he", role: "admin", source: "directory", seenHoursAgo: 3},
	{key: "maya", name: "Maya Cohen", email: "maya.cohen@corp.local", dept: "Security", title: "SOC Analyst", lang: "", role: "viewer", source: "directory", seenHoursAgo: 96},
	{key: "avi", name: "Avi Friedman", email: "avi.friedman@corp.local", dept: "Radio", title: "RF Engineer", lang: "en", role: "user", source: "directory", seenHoursAgo: -1},
	// App accounts from AD or added by email.
	{key: "ronit", name: "רונית ששון", email: "ronit.sasson@example.test", dept: "Applications", title: "Head of Change", lang: "he", role: "admin", source: "local", seenHoursAgo: 25, password: true},
	{key: "eitan", name: "איתן בן דוד", email: "eitan.bendavid@example.test", dept: "Storage", title: "Storage Lead", lang: "he", role: "viewer", source: "ad", seenHoursAgo: 50, password: true},
	{key: "shira", name: "שירה לוי", email: "shira.levy@example.test", dept: "Telephony", title: "Telephony Engineer", lang: "he", role: "user", source: "ad", seenHoursAgo: 1, password: true},
	{key: "gal", name: "גל חדד", email: "gal.hadad@example.test", dept: "Service Desk", title: "Service Desk Lead", lang: "he", role: "user", source: "local", seenHoursAgo: -1},
	{key: "lior", name: "ליאור אמסלם", email: "lior.amsalem@example.test", dept: "Finance IT", title: "Payroll Analyst", lang: "he", role: "user", source: "local", seenHoursAgo: -1},
	{key: "michal", name: "מיכל אוחנה", email: "michal.ohana@example.test", dept: "Applications", title: "SAP Basis Consultant", lang: "he", role: "user", source: "ad", seenHoursAgo: 120, approveOnly: true},
	{key: "roni", name: "רוני טל", email: "roni.tal@example.test", dept: "Network", title: "Firewall Administrator", lang: "he", role: "user", source: "ad", seenHoursAgo: 0, password: true},
	{key: "daniel", name: "Daniel Friedman", email: "daniel.friedman@example.test", dept: "Cloud", title: "Azure Engineer", lang: "en", role: "user", source: "ad", seenHoursAgo: 48, password: true},
	{key: "sarah", name: "Sarah Klein", email: "sarah.klein@example.test", dept: "Applications", title: "ERP Functional Lead", lang: "en", role: "user", source: "ad", seenHoursAgo: 216},
	{key: "michael", name: "Michael Brown", email: "michael.brown@example.test", dept: "Security", title: "Vulnerability Manager", lang: "en", role: "user", source: "ad", seenHoursAgo: 22},
	{key: "priya", name: "Priya Raman", email: "priya.raman@example.test", dept: "Infrastructure", title: "Database Administrator", lang: "en", role: "user", source: "ad", seenHoursAgo: 4},
	{key: "alex", name: "Alex Novak", email: "alex.novak@example.test", dept: "Storage", title: "Storage Administrator", lang: "en", role: "user", source: "directory", seenHoursAgo: -1},
	{key: "jonah", name: "Jonah Park", email: "jonah.park@example.test", dept: "Infrastructure", title: "Virtualization Engineer", lang: "", role: "user", source: "ad", seenHoursAgo: 288},
	{key: "lena", name: "Lena Schmidt", email: "lena.schmidt@example.test", dept: "Compliance", title: "Compliance Officer", lang: "en", role: "viewer", source: "local", seenHoursAgo: 144, password: true, noStartFinish: true},
	{key: "oren", name: "אורן דגן", email: "oren.dagan@example.test", dept: "Radio", title: "RF Team Lead", lang: "he", role: "user", source: "ad", seenHoursAgo: 720},
	{key: "hila", name: "הילה ביטון", email: "hila.biton@example.test", dept: "Sites", title: "Haifa Site Coordinator", lang: "he", role: "user", source: "ad", seenHoursAgo: 24, noStartFinish: true},
	{key: "amit", name: "עמית סגל", email: "amit.segal@example.test", dept: "Facilities", title: "Building Access Coordinator", lang: "he", role: "user", source: "local", seenHoursAgo: -1},
	{key: "tom", name: "Tom Weiss", email: "tom.weiss@example.test", dept: "Management Office", title: "IT Director", lang: "en", role: "viewer", source: "ad", seenHoursAgo: 72},
	{key: "nadav", name: "Nadav Rosen", email: "nadav.rosen@example.test", dept: "Network", title: "WAN Engineer", lang: "en", role: "user", source: "ad", seenHoursAgo: 2400, disabled: true},
}

// Outlook-linked groups use the mock directory's DNs, so the hourly sync keeps their
// members as they are here.
var seedGroups = []struct {
	name, email, dn string
	members         []string
}{
	{name: "Network Operations", members: []string{"roni", "nadav", "shira"}},
	{name: "IT Infra Managers", email: "it-infra-managers@corp.local", dn: "CN=IT Infra Managers,OU=Groups,DC=corp,DC=local", members: []string{"omer", "yossi"}},
	{name: "Network Team", email: "network-team@corp.local", dn: "CN=Network Team,OU=Groups,DC=corp,DC=local", members: []string{"dana", "avi"}},
	{name: "Storage & Backup", members: []string{"eitan", "alex", "jonah"}},
	{name: "SAP Basis", members: []string{"michal", "sarah", "priya"}},
	{name: "Control Room", members: []string{"ronit", "shira", "gal"}},
	{name: "Security Ops", members: []string{"maya", "michael", "lena"}},
	{name: "Sites & Facilities", members: []string{"hila", "amit", "yossi", "oren"}},
}

const (
	tSAPERP    = "SAP ERP (S/4HANA PRD)"
	tCRM       = "CRM (Dynamics 365)"
	tVPN       = "Remote access VPN"
	tDNS       = "Internal DNS"
	tAD        = "Active Directory (DC01–DC04)"
	tExchHyb   = "Email (Exchange hybrid)"
	tIntranet  = "Intranet portal"
	tVDI       = "VDI (Citrix farm)"
	tExchDAG   = "Exchange 2019 mailbox DAG"
	tHanaPRD   = "SAP HANA PRD cluster"
	tHanaQAS   = "SAP HANA QAS"
	tFWCore    = "Core firewall pair (FW-CORE)"
	tFWEdge    = "Perimeter firewall (FW-EDGE)"
	tS2S       = "Site-to-site VPN – Haifa"
	tWifiHQ    = "HQ Wi-Fi controller"
	tWifiHFA   = "Haifa Wi-Fi controller"
	tPrintHQ   = "Print server – HQ"
	tPrintHFA  = "Print server – Haifa"
	tAADC      = "Azure AD Connect"
	tFAS       = "Storage array NetApp FAS-A"
	tPure      = "Storage array Pure FlashArray-B"
	tProxy     = "Backup proxy pool (Veeam)"
	tRepo      = "Backup repository (Veeam REPO-01)"
	tVSphere   = "vSphere cluster PRD-A"
	tFS        = "File services FS-HQ"
	tPBX       = "מוקד שירות – טלפוניה"
	tTetra     = "TETRA radio core"
	tHQ        = "HQ building – Tel Aviv"
	tHFA       = "Haifa site"
	tBeerSheva = "Be'er Sheva DR site"
)

// Kinds: service, site or system. The first 8 entries are services.
var seedTargets = []struct{ name, kind string }{
	{tSAPERP, "service"}, {tCRM, "service"}, {tVPN, "service"}, {tDNS, "service"},
	{tAD, "service"}, {tExchHyb, "service"}, {tIntranet, "service"}, {tVDI, "service"},
	{tExchDAG, "system"}, {tHanaPRD, "system"}, {tHanaQAS, "system"}, {tFWCore, "system"},
	{tFWEdge, "system"}, {tS2S, "system"}, {tWifiHQ, "system"}, {tWifiHFA, "system"},
	{tPrintHQ, "system"}, {tPrintHFA, "system"}, {tAADC, "system"}, {tFAS, "system"},
	{tPure, "system"}, {tProxy, "system"}, {tRepo, "system"}, {tVSphere, "system"},
	{tFS, "system"}, {tPBX, "system"}, {tTetra, "system"},
	{tHQ, "site"}, {tHFA, "site"}, {tBeerSheva, "site"},
}

var seedTags = []struct{ name, color string }{
	{"Planned", "#2563eb"}, {"Network", "#0d9488"}, {"Storage", "#7c3aed"}, {"Patching", "#64748b"},
	{"Vendor", "#db2777"}, {"Weekend", "#ca8a04"}, {"Business critical", "#dc2626"}, {"Firmware", "#059669"},
}

// ---------------------------------------------------------------- downtimes

type scenario struct {
	name     string
	systems  []string
	tags     []string
	sev      int // severity of the first system: 0 = Full outage ... 4 = No impact
	rollback int // minutes
	purpose  string
	meaning  string
}

// statusOf returns the status and, for attention, the reason. Indexes match scenarios.
func statusOf(i int) (string, string) {
	switch {
	case i < 20:
		return "finished", ""
	case i < 24:
		return "cancelled", ""
	case i < 28:
		return "attention", "declined"
	case i < 31:
		return "attention", "unapproved"
	case i < 33:
		return "started", ""
	case i < 40:
		return "approved", ""
	case i < 50:
		return "pending", ""
	case i < 54:
		return "postponed", ""
	case i < 58:
		return "draft", ""
	case i == 58:
		return "pending", ""
	default:
		return "approved", ""
	}
}

var scenarios = []scenario{
	// ---- finished (0-19)
	{name: "Exchange DAG patching – December cumulative update", systems: []string{tExchDAG, tExchHyb}, tags: []string{"Patching", "Planned"}, sev: 2, rollback: 60,
		purpose: "Install the December cumulative update on the mailbox DAG. Each node is drained, patched and rebooted one at a time, so mail keeps flowing through the other copies.",
		meaning: "Mail can be slow for up to 20 minutes per node. Outlook reconnects by itself; no action is needed."},
	{name: "SAP HANA PRD firmware and kernel update", systems: []string{tHanaPRD, tSAPERP}, tags: []string{"Firmware", "Business critical", "Weekend"}, sev: 1, rollback: 180,
		purpose: `The hardware vendor released firmware 2.9.4 for the HANA nodes, fixing the memory leak that forced two restarts in October. Both nodes are updated in turn, then the kernel patch is applied to the application servers.

Before the window the vendor's engineer runs the pre-check on both nodes and we take a fresh full backup. If the first node does not come back within 40 minutes we stop, roll the firmware back on that node and reschedule the second one.

Payroll is not running that weekend, so the window was moved to Saturday night.`,
		meaning: "SAP ERP is read-only from 22:00 to about 02:00. Reports and the self-service portal show the previous night's data. Orders can be entered after the window."},
	{name: "Core firewall failover test", systems: []string{tFWCore}, tags: []string{"Network", "Planned"}, sev: 2, rollback: 15,
		purpose: "Quarterly test of the core firewall failover. The active unit is switched off for a few minutes and traffic should move to the standby without dropped sessions.",
		meaning: "Some long-lived sessions may reconnect. Internet access from HQ should continue."},
	{name: "NetApp FAS-A controller replacement", systems: []string{tFAS, tFS}, tags: []string{"Storage", "Vendor", "Business critical"}, sev: 1, rollback: 240,
		purpose: `Replace controller B on FAS-A after the failed fan module. The vendor swaps the controller, then the aggregate is rebalanced onto it.

File services on FS-HQ use the volumes on this array, so they are paused during the swap. The team copied the three busiest shares to FS-HQ scratch as a fallback.`,
		meaning: "Shared drives at HQ are unavailable for up to two hours. Desktop apps that store files on the share will show a delay."},
	{name: "HQ Wi‑Fi controller firmware", systems: []string{tWifiHQ}, tags: []string{"Network", "Firmware"}, sev: 3, rollback: 30,
		purpose: "Upgrade the HQ wireless controller to the current firmware, to fix roaming drops on floors 4 and 5.",
		meaning: "Wi‑Fi drops for a few minutes on each floor. Wired desks are not affected."},
	{name: "Print server move – HQ", systems: []string{tPrintHQ}, tags: []string{"Planned"}, sev: 4, rollback: 20,
		purpose: "Move the HQ print queues to the new print server. Printer addresses stay the same.",
		meaning: "Printing is unavailable for 20 minutes. Queued jobs are kept."},
	{name: "Domain controller reboot after security update", systems: []string{tAD}, tags: []string{"Patching"}, sev: 2, rollback: 30,
		purpose: "Monthly patch cycle for the domain controllers. DC03 and DC04 are patched and restarted one by one; DC01 and DC02 keep the sign-in service up.",
		meaning: "Sign-in can be slow for a few minutes when a DC restarts. Apps that cache logins keep working."},
	{name: "VPN gateway certificate renewal", systems: []string{tVPN}, tags: []string{"Network", "Planned"}, sev: 2, rollback: 20,
		purpose: "The VPN gateway certificate expires on the 20th. The new certificate is installed and the gateways are reloaded.",
		meaning: "Remote users have to reconnect once. Nothing else changes."},
	{name: "Veeam repository move to new array", systems: []string{tRepo, tPure}, tags: []string{"Storage", "Business critical"}, sev: 2, rollback: 120,
		purpose: `Move the Veeam backup repository from the old disk shelf to the Pure array, so the nightly jobs stop competing with the file restores.

The move runs as a storage migration with the repository in read-only mode. The nightly jobs are paused from 20:00. Restore tests run again on Sunday morning to prove the copies are usable.

If the migration is not done by 06:00 the jobs resume on the old shelf and the move is retried next week.`,
		meaning: "No backups run that night, and restores from that night are not possible until the Sunday test passes."},
	{name: "vSphere host firmware – PRD-A", systems: []string{tVSphere, tVDI}, tags: []string{"Firmware", "Patching"}, sev: 2, rollback: 90,
		purpose: "Firmware and driver update for the four hosts in PRD-A, one host at a time with vMotion. VDI sessions are moved off each host before it is patched.",
		meaning: "Some VDI sessions reconnect. Virtual machines stay up."},
	{name: "Internal DNS zone migration", systems: []string{tDNS}, tags: []string{"Network"}, sev: 2, rollback: 45,
		purpose: "Move the internal zones from the old DNS pair to DNS-INT-01..04. The old pair keeps answering until the TTL has passed.",
		meaning: "Name lookups may fail for a few minutes on some clients. Clear the DNS cache if a site still does not resolve."},
	{name: "CRM sandbox refresh", systems: []string{tCRM}, tags: []string{"Planned"}, sev: 4, rollback: 10,
		purpose: "Refresh the CRM sandbox from production data (personal data masked).",
		meaning: "The sandbox is unavailable. Production is not affected."},
	{name: "Haifa site power maintenance", systems: []string{tHFA, tWifiHFA, tPrintHFA, tS2S}, tags: []string{"Business critical", "Planned"}, sev: 1, rollback: 0,
		purpose: `The electrical contractor replaces the main distribution board at the Haifa site. The site runs on the generator for four hours.

Haifa Wi-Fi, the local print server and the site-to-site VPN are down while the switch is made. The generator was load-tested on Monday.`,
		meaning: "No one at the Haifa site can use the network. Phones on the contact-centre line are moved to Tel Aviv."},
	{name: "Azure AD Connect server upgrade", systems: []string{tAADC, tAD}, tags: []string{"Patching"}, sev: 3, rollback: 60,
		purpose: "Move the directory sync server to the new version. Password sync is paused while the server is down, so passwords changed in that window appear in the cloud only after the sync resumes.",
		meaning: "Cloud sign-in shows old passwords for up to 30 minutes. On-prem sign-in is not affected."},
	{name: "העברת מסד הנתונים של הפורטל הפנימי", systems: []string{tIntranet}, tags: []string{"Planned"}, sev: 3, rollback: 30,
		purpose: "העברת מסד הנתונים של הפורטל הפנימי לשרת חדש. הפורטל לא יהיה זמין בזמן ההעברה, וכל העדכונים שנשמרו בזמן הזה יישמרו אחריה.",
		meaning: "העובדים לא יוכלו להיכנס לפורטל בזמן ההעברה. אין צורך בפעולה מצד המשתמשים."},
	{name: "PBX firmware – מוקד שירות", systems: []string{tPBX}, tags: []string{"Vendor", "Planned"}, sev: 1, rollback: 45,
		purpose: "Firmware update on the contact-centre PBX. The vendor will be on the bridge the whole time.",
		meaning: "Calls to the service line may drop. Queued calls are routed to the voicemail menu."},
	{name: "TETRA core software upgrade", systems: []string{tTetra}, tags: []string{"Vendor", "Firmware"}, sev: 1, rollback: 120,
		purpose: "Upgrade the TETRA core to the release that fixes the group-call handover issue. Field radios are not updated during the window.",
		meaning: "Radio groups may not hand over between sites for about an hour."},
	{name: "Perimeter firewall rule cleanup", systems: []string{tFWEdge}, tags: []string{"Network"}, sev: 3, rollback: 15,
		purpose: "Remove the 40 unused rules that were left behind after the last migration. Each rule is checked against the last 90 days of logs before removal.",
		meaning: "If a rule was still in use the owning team will see blocked traffic. Rollback is a single config restore."},
	{name: "HQ UPS load test", systems: []string{tHQ}, tags: []string{"Planned", "Business critical"}, sev: 1, rollback: 0,
		purpose: "Yearly UPS load test in the HQ server room. The building's generator is started and the UPS carries the racks for ten minutes.",
		meaning: "The HQ server room runs on the UPS for ten minutes. Everything should stay up."},
	{name: "HANA QAS refresh from production", systems: []string{tHanaQAS}, tags: []string{"Planned"}, sev: 4, rollback: 60,
		purpose: "Copy the production data into the QAS system for the next release test cycle.",
		meaning: "QAS is unavailable. Production is not affected."},

	// ---- cancelled (20-23)
	{name: "Pure FlashArray expansion shelf", systems: []string{tPure}, tags: []string{"Vendor", "Storage"}, sev: 2, rollback: 60,
		purpose: "Add the second expansion shelf to the Pure array.", meaning: "Storage may be slow during the rebalance."},
	{name: "Site-to-site VPN re-keying – Haifa", systems: []string{tS2S}, tags: []string{"Network"}, sev: 2, rollback: 20,
		purpose: "Rotate the pre-shared keys on the Haifa tunnel.", meaning: "The tunnel drops for a few minutes."},
	{name: "Exchange hybrid wave 3 cutover", systems: []string{tExchHyb, tIntranet}, tags: []string{"Planned", "Business critical"}, sev: 1, rollback: 240,
		purpose: "Move the third group of mailboxes to the cloud, with the intranet mail links updated at the same time.",
		meaning: "Mailboxes in wave 3 are read-only for about 40 minutes each."},
	{name: "Be'er Sheva DR generator test", systems: []string{tBeerSheva}, tags: []string{"Planned", "Weekend"}, sev: 0, rollback: 0,
		purpose: "Load test of the DR site generator together with the storage failover.", meaning: "The DR site runs on its generator for two hours."},

	// ---- attention: declined (24-27)
	{name: "Core firewall firmware upgrade", systems: []string{tFWCore}, tags: []string{"Network", "Firmware"}, sev: 1, rollback: 60,
		purpose: "Upgrade both core firewalls to the firmware that fixes the VPN session leak.",
		meaning: "Failover is expected to take 30 seconds; long sessions may reconnect."},
	{name: "SAP ERP quarterly transport", systems: []string{tSAPERP, tCRM}, tags: []string{"Business critical"}, sev: 1, rollback: 120,
		purpose: "Import the quarterly transport into SAP ERP and the matching CRM configuration, in one window, so the two systems stay in step.",
		meaning: "SAP ERP and CRM are unavailable until the transport is confirmed. Orders can be taken on paper."},
	{name: "Pure FlashArray replication change", systems: []string{tPure, tRepo}, tags: []string{"Storage"}, sev: 2, rollback: 90,
		purpose: "Move replication from the old DR link to the new one, so the nightly copy finishes before the morning jobs start.",
		meaning: "Replication is paused for up to an hour. The nightly copy may finish late."},
	{name: "VPN gateway migration", systems: []string{tVPN, tS2S}, tags: []string{"Network", "Vendor"}, sev: 1, rollback: 60,
		purpose: "Move remote access and the Haifa tunnel to the new gateway pair. Remote users switch their profile once after the change.",
		meaning: "Remote access is unavailable for up to an hour. Users in Haifa lose the tunnel while it moves."},

	// ---- attention: start passed without full approval (28-30)
	{name: "Haifa Wi-Fi controller replacement", systems: []string{tWifiHFA}, tags: []string{"Network"}, sev: 2, rollback: 45,
		purpose: "Replace the Haifa wireless controller, which is past its support date.", meaning: "Wi‑Fi at the Haifa site is unavailable for about 30 minutes."},
	{name: "Backup proxy pool upgrade", systems: []string{tProxy}, tags: []string{"Patching"}, sev: 3, rollback: 30,
		purpose: "Upgrade the Veeam proxies to the current version, one proxy at a time.", meaning: "Some backup jobs run slower or queue for a short while."},
	{name: "AD schema extension", systems: []string{tAD}, tags: []string{"Business critical"}, sev: 1, rollback: 0,
		purpose: "Extend the Active Directory schema for the new HR attributes. Schema changes cannot be rolled back, so the forest backup is verified first.",
		meaning: "Directory writes are paused while the schema is extended. Sign-in continues on the other DCs."},

	// ---- started (31-32)
	{name: "NetApp ONTAP upgrade (rolling)", systems: []string{tFAS, tFS}, tags: []string{"Storage", "Vendor", "Business critical"}, sev: 2, rollback: 240,
		purpose: "Upgrade ONTAP on FAS-A in a rolling update. Each node is taken over by its partner while it is upgraded.",
		meaning: "Shared drives may be slow while the partner node carries the load."},
	{name: "HANA QAS restore test", systems: []string{tHanaQAS}, tags: []string{"Planned"}, sev: 4, rollback: 30,
		purpose: "Restore last night's backup into QAS to prove that the backup can be used.", meaning: "QAS is unavailable during the restore."},

	// ---- approved (33-39)
	{name: "Perimeter firewall replacement", systems: []string{tFWEdge, tVPN}, tags: []string{"Network", "Vendor", "Business critical"}, sev: 1, rollback: 180,
		purpose: `Replace the perimeter firewall pair, which reaches end of support next quarter. The new pair is cabled in parallel, the rule set is copied and checked, and then traffic is moved over in one step.

The remote access VPN is moved to the new pair at the same time, because it terminates on the same interfaces.

The security team asked us to keep the old pair powered until the end of the week.`,
		meaning: "Internet and remote access are down for up to 40 minutes. A decline has been noted by the network team and the cutover plan was changed to address it."},
	{name: "Exchange hybrid cumulative update", systems: []string{tExchHyb, tExchDAG}, tags: []string{"Patching"}, sev: 2, rollback: 60,
		purpose: "Apply the cumulative update to the hybrid servers and the mailbox DAG, one node at a time.", meaning: "Mail is slower for a few minutes per node."},
	{name: "HANA PRD memory expansion", systems: []string{tHanaPRD, tSAPERP}, tags: []string{"Business critical", "Vendor"}, sev: 0, rollback: 240,
		purpose: `Add memory to both HANA nodes, as agreed with the vendor after the September growth review. Both nodes are restarted, one after the other.

The DBA team takes a full backup and a log backup just before the window. A restore plan is in the change record.`,
		meaning: "SAP ERP is completely unavailable for about three hours. Batch jobs are moved to the Sunday window."},
	{name: "Azure AD Connect failover test", systems: []string{tAADC}, tags: []string{"Planned"}, sev: 2, rollback: 30,
		purpose: "Fail the directory sync over to the standby server and back again.", meaning: "Password sync pauses for about 15 minutes."},
	{name: "Haifa print server consolidation", systems: []string{tPrintHFA, tPrintHQ}, tags: []string{"Planned"}, sev: 3, rollback: 20,
		purpose: "Move the Haifa print queues onto the HQ print cluster. Haifa keeps its printers; only the server changes.",
		meaning: "Printing from Haifa is unavailable for 20 minutes."},
	{name: "DNS resolver change", systems: []string{tDNS}, tags: []string{"Network"}, sev: 2, rollback: 30,
		purpose: "Point the DHCP scopes at the new resolver addresses.", meaning: "Clients pick up the new resolver at their next lease renewal."},
	{name: "vSphere upgrade PRD-A", systems: []string{tVSphere, tIntranet, tVDI}, tags: []string{"Firmware", "Business critical"}, sev: 1, rollback: 180,
		purpose: "Upgrade vCenter and the PRD-A hosts to the new release. Virtual machines move off each host before it is upgraded.",
		meaning: "The intranet and VDI may slow down during the moves. No planned outage."},

	// ---- pending (40-49): Noa is an approver on 40-45
	{name: "Core switch replacement – HQ floor 3", systems: []string{tFWCore, tWifiHQ}, tags: []string{"Network", "Vendor"}, sev: 1, rollback: 90,
		purpose: "Replace the floor 3 core switch with the new model. Access switches are re-cabled to the new unit during the window.",
		meaning: "Floor 3 loses wired and Wi‑Fi access for up to 45 minutes."},
	{name: "HANA reorg before payroll", systems: []string{tHanaPRD}, tags: []string{"Business critical"}, sev: 1, rollback: 60,
		purpose: "Reorganise the largest HANA tables before the payroll run, to cut the batch time from six hours to three.",
		meaning: "HANA PRD is restarted once. Payroll batch starts after the window."},
	{name: "Wi‑Fi controller HQ firmware (rescheduled)", systems: []string{tWifiHQ}, tags: []string{"Network", "Firmware"}, sev: 3, rollback: 30,
		purpose: "Firmware update on the HQ wireless controller. The date moved because the vendor's engineer was not free.",
		meaning: "Wi‑Fi drops for a few minutes."},
	{name: "NetApp aggregate move", systems: []string{tFAS}, tags: []string{"Storage"}, sev: 2, rollback: 120,
		purpose: "Move the busiest volumes to the new aggregate, to free up the last disks on the old one.", meaning: "Volumes stay online; latency may rise during the move."},
	{name: "VPN certificate chain change", systems: []string{tVPN}, tags: []string{"Network"}, sev: 2, rollback: 30,
		purpose: "Install the new intermediate certificate on the VPN gateways.", meaning: "Clients may need to reconnect once."},
	{name: "Intranet portal index rebuild (rescheduled)", systems: []string{tIntranet}, tags: []string{"Planned"}, sev: 3, rollback: 30,
		purpose: "Rebuild the search index on the intranet portal. Search was slow after the last content import.",
		meaning: "Search is unavailable for about 20 minutes."},
	{name: "Backup repository expansion", systems: []string{tRepo}, tags: []string{"Storage"}, sev: 3, rollback: 0,
		purpose: "Add the new disk shelf to the backup repository. Existing backups are not touched.", meaning: "No impact expected."},
	{name: "מעבר לספק SIP חדש", systems: []string{tPBX}, tags: []string{"Vendor", "Business critical"}, sev: 1, rollback: 120,
		purpose: "החלפת ספק הטרנק הקולי לספק חדש. ביום המעבר יועברו כל מספרי מוקד השירות לספק החדש. שיחות נכנסות עלולות להיפסק לכמה דקות.",
		meaning: "שיחות נכנסות למוקד יתנתקו לכמה דקות. השיחות הממתינות יעברו להודעה קולית."},
	{name: "TETRA DR switch test", systems: []string{tTetra, tHQ}, tags: []string{"Planned"}, sev: 2, rollback: 60,
		purpose: "Switch the TETRA core to the DR node and back, to prove the DR path works.", meaning: "Radio groups may reconnect after the switch."},
	{name: "Badge access cutover – Tel Aviv", systems: []string{tHQ}, tags: []string{"Planned"}, sev: 3, rollback: 60,
		purpose: "Move the badge readers in the HQ lobby to the new access controllers.",
		meaning: "Badge doors fall back to manual mode for up to an hour. Reception has the override key."},

	// ---- postponed, no date yet (50-53)
	{name: "Perimeter firewall upgrade", systems: []string{tFWEdge}, tags: []string{"Vendor"}, sev: 1, rollback: 90,
		purpose: "Upgrade the perimeter firewalls to the supported release.", meaning: "Internet access may be interrupted for up to 30 minutes."},
	{name: "Haifa site power works", systems: []string{tHFA, tS2S, tWifiHFA}, tags: []string{"Business critical"}, sev: 1, rollback: 0,
		purpose: "The power works at the Haifa site need the new distribution board. The date will be set when the works plan is final.",
		meaning: "The site will run on the generator for a few hours."},
	{name: "CRM major release", systems: []string{tCRM}, tags: []string{"Planned"}, sev: 2, rollback: 120,
		purpose: "Upgrade CRM to the new major release. Customisations were re-tested in the sandbox last week.",
		meaning: "CRM is unavailable for up to two hours."},
	{name: "Exchange hybrid certificate rollover", systems: []string{tExchHyb}, tags: []string{"Planned"}, sev: 2, rollback: 30,
		purpose: "Replace the hybrid certificate before it expires.", meaning: "Hybrid mail flow may pause briefly."},

	// ---- draft (54-57): not published, only the planner and admins see them
	{name: "HANA PRD cold restart drill", systems: []string{tHanaPRD, tSAPERP}, tags: []string{"Business critical"}, sev: 0, rollback: 240,
		purpose: "Full cold restart of the HANA cluster to test the recovery runbook. Done once a year, outside payroll.",
		meaning: "SAP ERP is down for the length of the drill."},
	{name: "בדיקת עומס גנרטור – חיפה", systems: []string{tHFA}, tags: []string{"Planned"}, sev: 2, rollback: 0,
		purpose: "בדיקת עומס של הגנרטור בחיפה תחת עומס מלא, כדי לוודא שהמערכות יעברו לגיבוי בלי הפסקה.",
		meaning: "האתר יעבור לגנרטור לשעתיים. לא צפויה השפעה על המשתמשים."},
	{name: "Domain functional level raise", systems: []string{tAD}, tags: []string{"Planned"}, sev: 3, rollback: 0,
		purpose: "Raise the domain functional level after all DCs run the new OS.", meaning: "Replication may pause briefly on each DC."},
	{name: "Storage tiering pilot", systems: []string{tPure, tFAS}, tags: []string{"Storage"}, sev: 4, rollback: 60,
		purpose: "Pilot automatic tiering between the two arrays on one file share.", meaning: "No outage expected."},

	// ---- large ones (58-59)
	{name: "Q1 HQ data-centre power test (all core systems)", systems: nil, tags: []string{"Business critical", "Planned", "Weekend"}, sev: 1, rollback: 240,
		purpose: `The annual power test runs the HQ data centre on the building generator for three hours, with the UPS carrying the racks during the switch.

Every core system is included, so the window covers the whole list of affected systems. The owners of each system signed off on their own shutdown order, and the DBAs will take backups just before the window.

Each system has a restart checklist in the change record. The network team will confirm the links to Haifa and Be'er Sheva before the test starts.

The risk is that a system does not come back cleanly after the power is restored. For that reason the test is done on a Saturday night when the load is lowest.`,
		meaning: "Almost every system at HQ is down for part of the window. Remote sites keep running and the DR site takes the phone lines."},
	{name: "SAP ERP big-bang release with HANA and CRM integration", systems: nil, tags: []string{"Business critical", "Vendor", "Weekend"}, sev: 1, rollback: 360,
		purpose: `Go-live of the new SAP ERP release together with the HANA upgrade and the CRM integration. This is the biggest change of the year.

Cutover is planned in four stages. The first stage stops all write access, the second moves the database, the third reconnects the integrations and the fourth reopens orders.

Rehearsals were run twice in the sandbox, and the last one finished with 40 minutes to spare. The rollback plan restores the old database from the snapshot taken at the start of the window.`,
		meaning: "SAP ERP, CRM and the integrations are unavailable for up to six hours. Orders and invoices will be entered again from paper after the reopening."},
}

// ---------------------------------------------------------------- generator

type seeder struct {
	app     core.App
	rng     *rand.Rand
	loc     *time.Location
	now     time.Time
	seq     map[byte]int
	users   map[string]string // key -> user id
	targets map[string]string
	tags    map[string]string
	groups  map[string]string
	sevIDs  []string // worst first
	counts  map[string]int
	linked  int
}

func newSeeder(app core.App) *seeder {
	loc, err := time.LoadLocation(seedTZ)
	if err != nil {
		loc = time.FixedZone("IST", 2*3600)
	}
	return &seeder{
		app: app, loc: loc,
		rng:     rand.New(rand.NewPCG(20261217, 42)),
		now:     time.Now().UTC().Truncate(time.Minute),
		seq:     map[byte]int{},
		users:   map[string]string{},
		targets: map[string]string{},
		tags:    map[string]string{},
		groups:  map[string]string{},
		counts:  map[string]int{},
	}
}

func (s *seeder) id(kind byte) string {
	s.seq[kind]++
	return fmt.Sprintf("%s%c%09d", seedPrefix, kind, s.seq[kind])
}

func stamp(t time.Time) string { return t.UTC().Format("2006-01-02 15:04:05.000Z") }

// dateOrEmpty gives a DateField value, or empty for "no date".
func dateOrEmpty(t time.Time) any {
	if t.IsZero() {
		return ""
	}
	return stamp(t)
}

func (s *seeder) at(day, hour, minute int) time.Time {
	y, m, d := s.now.In(s.loc).Date()
	return time.Date(y, m, d+day, hour, minute, 0, 0, s.loc).UTC()
}

func (s *seeder) ago(d time.Duration) time.Time { return s.now.Add(-d) }

func (s *seeder) between(from, to time.Time) time.Time {
	if !to.After(from) {
		return from
	}
	return from.Add(time.Duration(s.rng.Int64N(int64(to.Sub(from)))))
}

func (s *seeder) days(n int) time.Duration { return time.Duration(n) * 24 * time.Hour }

func (s *seeder) uid(key string) string { return s.users[key] }

func (s *seeder) populate() error {
	sevs, err := s.app.FindAllRecords("severities")
	if err != nil {
		return err
	}
	order := map[string]int{}
	for _, r := range sevs {
		s.sevIDs = append(s.sevIDs, r.Id)
		order[r.Id] = r.GetInt("order")
	}
	sort.SliceStable(s.sevIDs, func(i, j int) bool { return order[s.sevIDs[i]] > order[s.sevIDs[j]] })
	if len(s.sevIDs) < 5 {
		return errors.New("expected the five default severities; run the server once to migrate")
	}

	if err := s.devAdmin(); err != nil {
		return err
	}
	for _, u := range seedUsers {
		if err := s.createUser(u); err != nil {
			return fmt.Errorf("user %s: %w", u.email, err)
		}
	}
	for _, t := range seedTargets {
		r, err := s.newRecord("targets", s.id('t'))
		if err != nil {
			return err
		}
		r.Set("name", t.name)
		r.Set("kind", t.kind)
		if err := s.save(r); err != nil {
			return fmt.Errorf("target %s: %w", t.name, err)
		}
		s.targets[t.name] = r.Id
	}
	for _, t := range seedTags {
		r, err := s.newRecord("tags", s.id('k'))
		if err != nil {
			return err
		}
		r.Set("name", t.name)
		r.Set("color", t.color)
		if err := s.save(r); err != nil {
			return fmt.Errorf("tag %s: %w", t.name, err)
		}
		s.tags[t.name] = r.Id
	}
	for _, g := range seedGroups {
		r, err := s.newRecord("groups", s.id('g'))
		if err != nil {
			return err
		}
		var members []string
		for _, k := range g.members {
			members = append(members, s.uid(k))
		}
		r.Set("name", g.name)
		r.Set("members", members)
		if g.dn != "" {
			r.Set("outlook_email", g.email)
			r.Set("outlook_dn", g.dn)
			r.Set("synced_at", dateOrEmpty(s.now.Add(-3*time.Hour)))
			s.linked++
		}
		if err := s.save(r); err != nil {
			return fmt.Errorf("group %s: %w", g.name, err)
		}
		s.groups[g.name] = r.Id
	}
	for i, sc := range scenarios {
		if err := s.downtime(i, sc); err != nil {
			return fmt.Errorf("downtime %d (%s): %w", i, sc.name, err)
		}
	}
	return nil
}

func (s *seeder) devAdmin() error {
	email := os.Getenv("DEV_ADMIN_EMAIL")
	if email == "" {
		email = devAdminMail
	}
	if rec, err := s.app.FindAuthRecordByEmail("users", email); err == nil {
		s.users["noa"] = rec.Id
		return nil
	}
	// Not signed in yet: create the same account the mock directory would, without a
	// seed id, so --reset keeps it.
	col, err := s.app.FindCollectionByNameOrId("users")
	if err != nil {
		return err
	}
	rec := core.NewRecord(col)
	rec.SetEmail(email)
	rec.SetVerified(true)
	rec.SetRandomPassword()
	rec.SetEmailVisibility(true)
	rec.Set("name", "Noa Peretz")
	rec.Set("department", "Control Room")
	rec.Set("title", "Shift Lead")
	rec.Set("role", "admin")
	rec.Set("source", "directory")
	rec.Set("password_set", false)
	if err := s.app.UnsafeWithoutHooks().Save(rec); err != nil {
		return fmt.Errorf("create dev admin: %w", err)
	}
	s.users["noa"] = rec.Id
	return nil
}

func (s *seeder) newRecord(collection, id string) (*core.Record, error) {
	col, err := s.app.FindCollectionByNameOrId(collection)
	if err != nil {
		return nil, err
	}
	r := core.NewRecord(col)
	r.Id = id
	return r, nil
}

func (s *seeder) save(r *core.Record) error {
	if err := s.app.UnsafeWithoutHooks().Save(r); err != nil {
		return err
	}
	s.counts[r.Collection().Name]++
	return nil
}

func (s *seeder) createUser(u seedUser) error {
	if rec, err := s.app.FindAuthRecordByEmail("users", u.email); err == nil {
		s.users[u.key] = rec.Id // already here (directory sign-in): reuse, don't change
		return nil
	}
	r, err := s.newRecord("users", s.id('u'))
	if err != nil {
		return err
	}
	r.SetEmail(u.email)
	r.SetVerified(true)
	if u.password {
		r.SetPassword(seedPassword)
	} else {
		r.SetRandomPassword()
	}
	r.SetEmailVisibility(true)
	r.RefreshTokenKey()
	r.Set("name", u.name)
	r.Set("department", u.dept)
	r.Set("title", u.title)
	r.Set("role", u.role)
	r.Set("source", u.source)
	r.Set("language", u.lang)
	r.Set("password_set", u.password)
	r.Set("disabled", u.disabled)
	if u.seenHoursAgo >= 0 {
		r.Set("last_seen", dateOrEmpty(s.ago(time.Duration(u.seenHoursAgo)*time.Hour+time.Duration(s.rng.IntN(50))*time.Minute)))
	}
	r.Set("email_prefs", map[string]any{
		"start_finish": !u.noStartFinish, "changes": true, "approve_only": u.approveOnly,
	})
	if err := s.save(r); err != nil {
		return err
	}
	s.users[u.key] = r.Id
	return nil
}

func (s *seeder) stampRow(table, id string, created, updated time.Time) error {
	_, err := s.app.DB().NewQuery("UPDATE " + table + " SET created = {:c}, updated = {:u} WHERE id = {:id}").
		Bind(dbx.Params{"c": stamp(created), "u": stamp(updated), "id": id}).Execute()
	return err
}

// ---------------------------------------------------------------- one downtime

type seedEvent struct {
	at      time.Time
	typ     string
	actor   string
	subject string
	text    string
	data    map[string]any
}

type seedPart struct {
	key, kind, group string
	plan             string // approved | declined | pending (approvers)
	via, by, reason  string
	at               time.Time
	emailed          time.Time
}

var declineReasons = []string{
	"Month-end payroll run is that night.",
	"Our on-call engineer is off that week.",
	"Need the vendor to confirm the patch first.",
	"Clashes with the bank file upload.",
	"We are in a change freeze on that system until Friday.",
	"Can we move it a week? The monthly close is that night.",
	"לילה זה יש לנו ריצת שכר. אי אפשר.",
	"נדחה בבקשה לשבוע הבא, יש לנו בדיקת ביקורת.",
}

var commentTexts = []string{
	"Can we start 30 minutes earlier? Last time the VPN was still busy at 22:30.",
	"Our team is ready. Please post in the channel when it's done.",
	"Keep the old image until Friday in case we need to roll back.",
	"מאשרים, צוות הרשת מוכן לחלון.",
	"אפשר לדחות בשעה? יש לנו ריצת שכר באותו לילה.",
	"Vendor confirmed they will be on the bridge from 22:00.",
	"Thanks for the heads-up, I'll tell the contact centre.",
}

var seedNotes = []string{
	"Only the DR copy is affected.", "Rolling, one node at a time.", "Read-only during the window.",
	"Vendor engineer on site.", "Users on VPN will be disconnected.", "בדיקה ידנית אחרי החלון.",
	"No user impact expected; monitoring only.", "Failover to Be'er Sheva if needed.",
}

// window gives when the downtime runs; zero times mean "no date yet".
func (s *seeder) window(i int, status, reason string) (time.Time, time.Time) {
	switch {
	case status == "finished":
		day := -(3 + s.rng.IntN(85))
		start := s.at(day, []int{20, 21, 22, 23, 6}[s.rng.IntN(5)], 0)
		return start, start.Add(time.Duration(60+30*s.rng.IntN(8)) * time.Minute)
	case i == 20:
		return s.at(-12, 22, 0), s.at(-12, 22, 0).Add(4 * time.Hour)
	case i == 21:
		return s.at(-40, 20, 0), s.at(-40, 20, 0).Add(3 * time.Hour)
	case status == "cancelled":
		return s.at(18+(i-22)*15, 22, 0), s.at(18+(i-22)*15, 22, 0).Add(4 * time.Hour)
	case status == "attention" && reason == "declined":
		start := s.at(6+s.rng.IntN(34), 21+s.rng.IntN(3), 0)
		return start, start.Add(time.Duration(2+s.rng.IntN(5)) * time.Hour)
	case status == "attention" && reason == "unapproved":
		start := s.at([]int{-1, -7, -21}[i-28], []int{22, 23, 21}[i-28], 0)
		return start, start.Add(3 * time.Hour)
	case i == 31:
		start := s.now.Add(-5 * time.Hour).Truncate(15 * time.Minute)
		return start, s.now.Add(60 * time.Hour)
	case i == 32:
		start := s.now.Add(-26 * time.Hour).Truncate(15 * time.Minute)
		return start, s.now.Add(30 * time.Hour)
	case status == "approved" && i < 59:
		start := s.at(5+s.rng.IntN(45), 21+s.rng.IntN(2), 0)
		return start, start.Add(time.Duration(3+s.rng.IntN(4)) * time.Hour)
	case status == "approved":
		start := s.at(14, 22, 0)
		return start, s.at(15, 6, 0)
	case i == 58:
		return s.at(25, 21, 0), s.at(26, 5, 0)
	case status == "pending" && i >= 40 && i < 46:
		start := s.at(3+(i-40)*2, 22, 0)
		return start, start.Add(time.Duration(90+30*s.rng.IntN(4)) * time.Minute)
	case status == "pending":
		start := s.at(2+s.rng.IntN(58), 20+s.rng.IntN(3), 0)
		return start, start.Add(time.Duration(2+s.rng.IntN(4)) * time.Hour)
	case status == "postponed":
		return time.Time{}, time.Time{}
	default: // draft
		start := s.at(10+s.rng.IntN(45), 22, 0)
		return start, start.Add(3 * time.Hour)
	}
}

func (s *seeder) downtime(i int, sc scenario) error {
	status, reason := statusOf(i)
	big := i >= 58
	start, end := s.window(i, status, reason)

	// Creator: an admin. Noa creates some of them, but not the ones where she is
	// waiting on an answer (she is an approver there).
	creatorKeys := []string{"ronit", "yossi", "noa"}
	creator := creatorKeys[s.rng.IntN(len(creatorKeys))]
	if (i >= 40 && i < 46) || i == 24 || i == 26 {
		creator = []string{"ronit", "yossi"}[s.rng.IntN(2)]
	}
	cancelled := i == 20 || i == 21 || i == 22 || i == 23

	// Timeline: when it was created, published and when decisions could fall.
	var created, decideTo, extra time.Time
	switch {
	case status == "draft":
		created = s.ago(s.days(1 + s.rng.IntN(6)))
	case status == "postponed":
		created = s.ago(s.days(25 + s.rng.IntN(15)))
		extra = s.ago(s.days(2 + s.rng.IntN(4)))
	case cancelled && i < 22: // past start, cancelled a few days before
		created = start.Add(-s.days(14))
		extra = start.Add(-s.days(2))
		decideTo = extra
	case cancelled:
		created = s.ago(s.days(12))
		extra = s.ago(s.days(2))
		decideTo = extra
	case !start.After(s.now): // started, finished, or unapproved past start
		created = start.Add(-s.days(6 + s.rng.IntN(10)))
		decideTo = start.Add(-time.Hour)
	default: // future
		created = s.ago(s.days(4 + s.rng.IntN(18)))
		decideTo = s.now.Add(-30 * time.Minute)
	}
	if i == 42 || i == 45 { // rescheduled: approvals started over afterwards
		created = s.ago(s.days(20))
		extra = s.ago(s.days(2))
	}
	pub := created.Add(time.Hour)
	if decideTo.Before(pub.Add(3 * time.Hour)) {
		decideTo = pub.Add(3 * time.Hour)
	}

	// Participants.
	n := 2 + s.rng.IntN(5) // approvers: 2..6
	if big {
		n = 12
	}
	seen := map[string]bool{creator: true}
	var parts []*seedPart
	add := func(key, kind, group string) bool {
		if seen[key] || s.users[key] == "" {
			return false
		}
		seen[key] = true
		parts = append(parts, &seedPart{key: key, kind: kind, group: group})
		return true
	}
	approverPool := []string{"dana", "omer", "yossi", "maya", "avi", "priya", "alex", "michal", "sarah", "ronit",
		"roni", "eitan", "michael", "jonah", "daniel", "shira", "oren", "hila", "lena", "tom", "gal", "lior", "amit"}
	shuffled := s.rng.Perm(len(approverPool))
	noaIn := (i == 24 || i == 26 || (i >= 40 && i < 46) || s.rng.IntN(4) == 0) && creator != "noa"
	if noaIn {
		add("noa", "approve", "")
	}
	for _, j := range shuffled {
		if len(parts) >= n {
			break
		}
		add(approverPool[j], "approve", "")
	}
	// Informed people; big downtimes inform everyone else.
	var informPool []string
	for _, u := range seedUsers {
		informPool = append(informPool, u.key)
	}
	for _, j := range s.rng.Perm(len(informPool)) {
		k := informPool[j]
		if big {
			add(k, "inform", "")
			continue
		}
		if len(parts) >= n+3+s.rng.IntN(6) {
			break
		}
		if k != "nadav" || s.rng.IntN(4) == 0 {
			add(k, "inform", "")
		}
	}
	if !big {
		for _, gi := range s.rng.Perm(len(seedGroups))[:s.rng.IntN(3)] {
			g := seedGroups[gi]
			for _, k := range g.members {
				add(k, "inform", g.name)
			}
		}
	} else {
		add("nadav", "inform", "")
		add("noa", "inform", "")
	}
	sort.SliceStable(parts, func(a, b int) bool { return parts[a].kind < parts[b].kind })

	var approvers []*seedPart
	for _, p := range parts {
		if p.kind == "approve" {
			approvers = append(approvers, p)
		}
	}
	if len(approvers) == 0 && status != "draft" {
		return fmt.Errorf("no approvers planned")
	}

	// Decisions for each approver.
	plan := s.plan(i, status, reason, approvers)
	var evs []seedEvent
	push := func(at time.Time, typ, actor, subject, text string, data map[string]any) {
		evs = append(evs, seedEvent{at: at, typ: typ, actor: actor, subject: subject, text: text, data: data})
	}
	var lastDecision, declineAt, overrideAt time.Time
	for idx, p := range approvers {
		p.plan = plan[idx]
		if p.plan == "pending" {
			continue
		}
		p.at = s.between(pub.Add(15*time.Minute), decideTo)
		if p.plan == "declined" {
			p.reason = declineReasons[s.rng.IntN(len(declineReasons))]
			if i == 1 || i == 33 {
				p.reason = "The bank file run overlaps with the window. Can we shift it an hour?"
			}
			declineAt = p.at
		}
		p.via, p.by = s.via()
		if p.via == "manual" {
			p.by = []string{"ronit", "yossi", "noa"}[s.rng.IntN(3)]
		}
		if p.plan == "approved" && p.at.After(lastDecision) {
			lastDecision = p.at
		}
	}
	if i == 1 || i == 33 { // declined, then an admin went ahead anyway
		overrideAt = declineAt.Add(3 * time.Hour)
		if overrideAt.After(decideTo) {
			overrideAt = decideTo
		}
	}
	if !lastDecision.IsZero() && !overrideAt.IsZero() && overrideAt.After(lastDecision) {
		lastDecision = overrideAt
	}

	// Activity, in order of time.
	creatorID := s.uid(creator)
	if status == "draft" {
		push(created, "drafted", creatorID, "", "", nil)
	} else {
		push(created, "created", creatorID, "", "", nil)
		for k, p := range parts {
			push(pub.Add(time.Duration(k)*time.Minute), "participant_added", creatorID, s.uid(p.key), "", map[string]any{"kind": p.kind})
		}
	}
	for _, p := range approvers {
		uid := s.uid(p.key)
		switch {
		case p.plan == "pending":
		case p.via == "manual":
			byID := s.uid(p.by)
			push(p.at, "recorded", byID, uid, p.reason, map[string]any{"decision": decisionOf(p.plan), "via": "manual"})
			how := []string{"phone", "in_person", "other"}[s.rng.IntN(3)]
			push(p.at.Add(time.Minute), "recorded_how", byID, uid, p.reason, map[string]any{"how": how})
		case p.plan == "declined":
			push(p.at, "declined", uid, uid, p.reason, map[string]any{"decision": "rejected", "via": p.via})
		default:
			push(p.at, "approved", uid, uid, "", map[string]any{"decision": "approved", "via": p.via})
		}
		if p.plan == "declined" && s.rng.IntN(4) == 0 {
			push(p.at.Add(2*time.Hour), "decline_reason", uid, uid, p.reason+" We will send the detail by email.", nil)
		}
	}
	if !overrideAt.IsZero() {
		push(overrideAt, "override", creatorID, "", "", nil)
	}
	if !lastDecision.IsZero() && (status == "approved" || status == "started" || status == "finished") &&
		(allApproved(approvers) || !overrideAt.IsZero()) {
		push(lastDecision, "approved_all", "", "", "", nil)
	}
	if i%7 == 3 && status != "draft" {
		push(pub.Add(s.days(1)), "edited", creatorID, "", "", nil)
	}
	if i == 40 {
		push(s.ago(s.days(1)), "reminded", creatorID, "", "", map[string]any{"count": len(approvers)})
	}
	if i == 42 || i == 45 {
		push(extra, "rescheduled", creatorID, "", "", map[string]any{"to": []string{stamp(start), stamp(end)}})
	}
	if i == 5 || i == 12 || i == 40 { // someone was taken off the list
		push(pub.Add(s.days(2)), "participant_removed", creatorID, s.uid(s.noSeedAt(seen)), "", nil)
	}
	if i%3 == 0 && status != "draft" {
		for c := 0; c < 1+s.rng.IntN(3); c++ {
			actor := creatorID
			if len(approvers) > 0 && s.rng.IntN(2) == 0 {
				actor = s.uid(approvers[s.rng.IntN(len(approvers))].key)
			}
			push(s.between(pub, s.now), "comment", actor, "", commentTexts[s.rng.IntN(len(commentTexts))], nil)
		}
	}
	switch status {
	case "cancelled":
		push(extra, "cancelled", creatorID, "", "Vendor and business agreed to reschedule.", nil)
	case "postponed":
		push(extra, "postponed", creatorID, "", []string{"Waiting for the vendor licence.", "Municipal permit still pending.",
			"Business asked for another testing round.", "Certificate authority delayed the new cert."}[i-50], nil)
	case "started":
		push(start.Add(time.Minute), "started", "", "", "", nil)
	case "finished":
		push(start.Add(time.Minute), "started", "", "", "", nil)
		push(end.Add(time.Minute), "finished", "", "", "", nil)
	case "attention":
		if reason == "unapproved" {
			push(start.Add(time.Minute), "attention", "", "", "", map[string]any{"reason": "unapproved"})
		}
	}
	sort.SliceStable(evs, func(a, b int) bool { return evs[a].at.Before(evs[b].at) })

	// Downtime record.
	d, err := s.newRecord("downtimes", s.id('d'))
	if err != nil {
		return err
	}
	ids := make([]string, 0, len(sc.systems))
	for _, n := range sc.systems {
		ids = append(ids, s.targets[n])
	}
	if big {
		for _, t := range seedTargets {
			ids = append(ids, s.targets[t.name])
		}
		if i == 59 {
			ids = ids[:25]
		} else {
			ids = ids[:len(seedTargets)]
		}
	}
	tagIDs := make([]string, 0, len(sc.tags))
	for _, t := range sc.tags {
		tagIDs = append(tagIDs, s.tags[t])
	}
	contact := creatorID
	if s.rng.IntN(10) < 3 && !big {
		contact = s.uid(approverPool[s.rng.IntN(len(approverPool))])
	}
	d.Set("name", sc.name)
	// Plain text with blank lines between paragraphs, as the plan form saves it.
	d.Set("purpose", sc.purpose)
	d.Set("meaning", sc.meaning)
	d.Set("rollback_minutes", sc.rollback)
	d.Set("start", dateOrEmpty(start))
	d.Set("end", dateOrEmpty(end))
	d.Set("status", status)
	d.Set("attention_reason", reason)
	d.Set("override", i == 1 || i == 33)
	d.Set("creator", creatorID)
	d.Set("contact", contact)
	d.Set("tags", tagIDs)
	ics := 0
	if i == 42 || i == 45 {
		ics = 1
	}
	d.Set("ics_sequence", ics)
	if err := s.save(d); err != nil {
		return err
	}
	last := created
	for _, e := range evs {
		if e.at.After(last) {
			last = e.at
		}
	}
	if err := s.stampRow("downtimes", d.Id, created, last); err != nil {
		return err
	}

	// Participants: approvers keep their decision; everyone gets the first mail at publish.
	for _, p := range parts {
		r, err := s.newRecord("downtime_participants", s.id('p'))
		if err != nil {
			return err
		}
		state := ""
		if p.kind == "approve" {
			state = map[string]string{"approved": "approved", "declined": "rejected", "pending": "pending", "": "pending"}[p.plan]
		}
		r.Set("downtime", d.Id)
		r.Set("user", s.uid(p.key))
		r.Set("kind", p.kind)
		r.Set("group_name", p.group)
		r.Set("state", state)
		r.Set("via", "")
		r.Set("recorded_by", "")
		r.Set("reason", "")
		r.Set("decided_at", "")
		emailed := pub
		if status == "draft" {
			emailed = time.Time{}
		}
		if i == 42 || i == 45 {
			emailed = extra
		}
		r.Set("last_emailed", dateOrEmpty(emailed))
		if p.kind == "approve" && p.plan != "pending" && p.plan != "" && !p.at.IsZero() {
			r.Set("via", p.via)
			r.Set("decided_at", dateOrEmpty(p.at))
			if p.by != "" {
				r.Set("recorded_by", s.uid(p.by))
			}
			r.Set("reason", p.reason)
		}
		if err := s.save(r); err != nil {
			return err
		}
		upd := pub
		if !p.at.IsZero() {
			upd = p.at
		}
		if err := s.stampRow("downtime_participants", r.Id, pub, upd); err != nil {
			return err
		}
		// The reminders are marked as sent so the cron never mails seeded people.
		for _, off := range []int{1440, 180, 30} {
			rm, err := s.newRecord("reminders_sent", s.id('r'))
			if err != nil {
				return err
			}
			rm.Set("participant", r.Id)
			rm.Set("offset", off)
			if err := s.save(rm); err != nil {
				return err
			}
		}
	}

	for _, t := range ids {
		if t == "" {
			continue
		}
		r, err := s.newRecord("downtime_affected", s.id('a'))
		if err != nil {
			return err
		}
		sev := sc.sev
		if t != ids[0] {
			sev = sc.sev + s.rng.IntN(5-sc.sev)
		}
		if big {
			sev = 1 + s.rng.IntN(4)
		}
		note := ""
		if s.rng.IntN(10) < 3 {
			note = seedNotes[s.rng.IntN(len(seedNotes))]
		}
		r.Set("downtime", d.Id)
		r.Set("target", t)
		r.Set("severity", s.sevIDs[sev])
		r.Set("note", note)
		if err := s.save(r); err != nil {
			return err
		}
		if err := s.stampRow("downtime_affected", r.Id, pub, pub); err != nil {
			return err
		}
	}

	for _, e := range evs {
		a, err := s.newRecord("activity", s.id('e'))
		if err != nil {
			return err
		}
		a.Set("downtime", d.Id)
		a.Set("actor", e.actor)
		a.Set("type", e.typ)
		a.Set("subject", e.subject)
		a.Set("text", e.text)
		if e.data != nil {
			a.Set("data", e.data)
		}
		if err := s.save(a); err != nil {
			return err
		}
		if _, err := s.app.DB().NewQuery("UPDATE activity SET created = {:c} WHERE id = {:id}").
			Bind(dbx.Params{"c": stamp(e.at), "id": a.Id}).Execute(); err != nil {
			return err
		}
	}
	s.counts["status:"+status]++
	return nil
}

// noSeedAt returns a seeded user who is not on the downtime (for a removal event).
func (s *seeder) noSeedAt(seen map[string]bool) string {
	for _, u := range seedUsers {
		if !seen[u.key] && u.key != "nadav" {
			return u.key
		}
	}
	return "tom"
}

func decisionOf(plan string) string {
	if plan == "declined" {
		return "rejected"
	}
	return "approved"
}

func allApproved(approvers []*seedPart) bool {
	for _, p := range approvers {
		if p.plan != "approved" {
			return false
		}
	}
	return len(approvers) > 0
}

// via picks how an approval came in.
func (s *seeder) via() (string, string) {
	switch r := s.rng.IntN(100); {
	case r < 55:
		return "email", ""
	case r < 80:
		return "app", ""
	default:
		return "manual", ""
	}
}

// plan says what each approver did, by their position in the list.
func (s *seeder) plan(i int, status, reason string, approvers []*seedPart) []string {
	n := len(approvers)
	out := make([]string, n)
	fill := func(v string) {
		for k := range out {
			out[k] = v
		}
	}
	switch {
	case status == "draft" || status == "postponed" || i == 42 || i == 45:
		fill("pending")
	case status == "finished" || status == "started" || (status == "approved" && i != 33):
		fill("approved")
		if i == 1 && n > 0 {
			out[0] = "declined"
		}
		if i == 2 && n > 0 {
			out[n-1] = "pending"
		}
	case i == 33:
		fill("approved")
		out[0] = "declined"
	case status == "cancelled":
		for k := range out {
			if k < n/2 {
				out[k] = "approved"
			} else {
				out[k] = "pending"
			}
		}
	case status == "attention" && reason == "declined":
		// Noa stays pending (she is on the Needs-you list); one or two others decline.
		declines := 1
		if n >= 6 {
			declines = 2
		}
		for k, p := range approvers {
			switch {
			case p.key == "noa":
				out[k] = "pending"
			case declines > 0:
				out[k] = "declined"
				declines--
			case s.rng.IntN(3) == 0:
				out[k] = "pending"
			default:
				out[k] = "approved"
			}
		}
	case status == "attention" && reason == "unapproved":
		for k := range out {
			if s.rng.IntN(2) == 0 {
				out[k] = "approved"
			} else {
				out[k] = "pending"
			}
		}
		out[n-1] = "pending"
	case status == "pending":
		k := s.rng.IntN(n) // approved count 0..n-1
		for j := range out {
			out[j] = "pending"
		}
		order := s.rng.Perm(n)
		for _, j := range order {
			if k == 0 {
				break
			}
			if approvers[j].key == "noa" && i >= 40 && i < 46 {
				continue
			}
			out[j] = "approved"
			k--
		}
		if i == 58 {
			fill("pending")
			for j := 0; j < 4 && j < n; j++ {
				out[j] = "approved"
			}
		}
	}
	return out
}

// ---------------------------------------------------------------- report

func (s *seeder) report() {
	fmt.Printf("Seeded %s (run %s)\n", s.dataDir(), s.now.Format(time.RFC3339))
	fmt.Printf("  users: %d   groups: %d (%d Outlook-linked)   systems: %d   tags: %d\n",
		len(seedUsers), len(seedGroups), s.linked, len(seedTargets), len(seedTags))
	fmt.Printf("  downtimes: %d   participants: %d   affected rows: %d   activity events: %d\n",
		s.counts["downtimes"], s.counts["downtime_participants"], s.counts["downtime_affected"], s.counts["activity"])
	var sts []string
	for k, v := range s.counts {
		if strings.HasPrefix(k, "status:") {
			sts = append(sts, fmt.Sprintf("%s %d", strings.TrimPrefix(k, "status:"), v))
		}
	}
	sort.Strings(sts)
	fmt.Printf("  by status: %s\n", strings.Join(sts, ", "))
}

func (s *seeder) dataDir() string {
	wd, _ := os.Getwd()
	return filepath.Join(wd, "pb_data")
}
