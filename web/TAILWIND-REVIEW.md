# Downtime migration review

The visual reference is main at `b6f148d`. No visual change is proposed.

The React components now own their Tailwind utilities. [Shared control styles](src/components/ui/control-styles.ts) group repeated utility strings for elements that share an appearance but have different semantics. [Button](src/components/ui/button.tsx), [Input, Textarea and Select](src/components/ui/input.tsx), [Sheet](src/components/ui/sheet.tsx), [Menu](src/components/ui/dropdown-menu.tsx) and [Popover](src/components/ui/popover.tsx) retain the original behavior. Some class names remain as selectors for descendant styles, dynamic states and end-to-end tests.

## Remaining CSS for approval

[Index.css](src/index.css) is the only stylesheet. It contains the Tailwind entry point, font imports and these exceptions.

- [ ] **Theme and document defaults.** Light and dark tokens, fluid root sizing, Hebrew typography, global focus outlines, numeric alignment and document scrolling around sticky navigation.
- [ ] **Motion.** Shared keyframes and reduced-motion preferences. The component utilities choose when to use the animations.
- [ ] **Ding.** Toast measurements, theme, viewport position and reduced motion. The library reads computed sizes in pixels.
- [ ] **FullCalendar.** The library generates its own month grid. The overrides target its cells, labels and events at desktop and mobile widths.

## Component-level review

| Surface | Implementation | What to check |
| --- | --- | --- |
| Navigation | [App shell](src/components/app-shell.tsx) | Sticky header, mobile navigation, account menu |
| Home | [Dashboard](src/pages/dashboard.tsx) and [Needs you](src/components/needs-you.tsx) | Column switch, card motion, touch actions |
| Planning | [Planner](src/pages/downtime-form.tsx) | Step indicators, scrolling, footer, schedule picker |
| Detail | [Downtime](src/pages/downtime.tsx) | Timeline, participant columns, comment field |
| Month view | [Calendar](src/pages/calendar.tsx) | Event clipping, today highlight, RTL borders |

## Visual regression test

Run `BASELINE_DIST=/absolute/path/to/previous/dist bun run e2e visual-parity` from the web directory with a trusted production build of the previous revision. The test serves both frontends against the same temporary backend. It compares full-page Chromium screenshots byte for byte after fonts load and the viewport repaints. A mismatch attaches both images to the test result.

The 52 comparisons cover login, home, calendar, all four planner steps, detail, edit, email approval, users, groups and settings. Each runs at 390 × 900 and 1440 × 900 in English/light and Hebrew/dark. The approval fixture specifies English. These are resting states with reduced motion. Hover, focus, transitions, other viewport sizes and other browsers are outside this pixel comparison.
