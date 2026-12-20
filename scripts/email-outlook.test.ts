import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";

type Email = Record<string, unknown>;
type Render = (email: Email, language: string) => string;

const source = readFileSync(path.join(import.meta.dir, "../server/pb_hooks/lib.js"), "utf8");
const app = {
	findRecordById: () => {
		throw new Error("no settings record");
	},
	settings: () => ({ meta: { senderName: "Downtime" } }),
};
const os = { getenv: () => "" };
const render = new Function(
	"module",
	"$app",
	"$os",
	`${source}\nreturn emailHtml`,
)({}, app, os) as Render;

const link = "https://downtime.example/downtimes/abc?a=1&b=2";
const approveUrl = "https://downtime.example/approve/token?a=1&b=2";

const shared: Email = {
	person: "Dana <Levi>",
	downtime: 'Database "upgrade" & patch',
	when: "Mon 21 Dec 2026, 22:00–23:30",
	span: { startDay: "Mon 21 Dec", startTime: "22:00", endDay: "Mon 21 Dec", endTime: "23:30", length: "1 hour 30 minutes" },
	heading: "Planned downtime",
	intro: "Here’s what to expect.",
	link,
	purpose: "First line\nSecond <line>",
	meaning: "No access",
	rollback: "30 minutes",
	contact: { name: "Noa", email: "noa@corp.local" },
	affected: Array.from({ length: 6 }, (_, index) => ({
		target: `Service ${index}`,
		severity: "Down",
		color: "#b4441f",
	})),
};

const emails = {
	approval: { ...shared, approveUrl, ics: true },
	informational: { ...shared, quote: { label: "reason", text: "Moved\nagain" } },
};

const msoBlock = /<!--\[if mso\]>([\s\S]*?)<!\[endif\]-->/g;
const modernBlock = /<!--\[if !mso\]><!-->[\s\S]*?<!--<!\[endif\]-->/g;
const modernMarkers = /<!--\[if !mso\]><!-->|<!--<!\[endif\]-->/g;
const asModern = (html: string) => html.replace(msoBlock, "").replace(modernMarkers, "");
const asOutlook = (html: string) => html.replace(modernBlock, "").replace(msoBlock, "$1");
const count = (html: string, pattern: RegExp) => html.match(pattern)?.length ?? 0;

for (const language of ["he", "en"]) {
	for (const [kind, email] of Object.entries(emails)) {
		describe(`${language} ${kind} email`, () => {
			const html = render(email, language);
			const outlook = asOutlook(html);
			const direction = language === "he" ? "rtl" : "ltr";
			const target = kind === "approval" ? approveUrl : link;
			const escapedTarget = target.replaceAll("&", "&amp;");

			test("keeps the markup other clients render", () => {
				expect(asModern(html)).toMatchSnapshot();
			});

			test("fixes the Outlook width at 560px", () => {
				expect(outlook).toContain(`width="560" dir="${direction}"`);
			});

			test("draws a fully clickable Outlook button", () => {
				expect(outlook).toContain(`href="${escapedTarget}" style="height:48px`);
				expect(outlook).toContain(`<center dir="${direction}"`);
				expect(outlook).not.toContain('class="action"');
			});

			test("draws the logo and padded panel without unsupported boxes", () => {
				expect(outlook).toContain("<v:group");
				expect(outlook).toContain('bgcolor="#f6f4ef" style="padding:16px 18px"');
				expect(outlook).not.toContain("display:inline-block;vertical-align:middle;background");
			});

			test("keeps tables balanced, line breaks and escaping", () => {
				expect(count(outlook, /<table\b/g)).toBe(count(outlook, /<\/table>/g));
				expect(count(outlook, /<div\b/g)).toBe(count(outlook, /<\/div>/g));
				expect(count(asModern(html), /<div\b/g)).toBe(count(asModern(html), /<\/div>/g));
				expect(outlook).toContain("First line<br>\nSecond &lt;line&gt;");
				expect(html).not.toContain("<Levi>");
			});
		});
	}
}
