# Motion: before and after

Each clip runs the old build (67a71cd) and the new one side by side. Both use the same seeded test data and the same scripted clicks, at half speed. The orange dot is the pointer. Server answers are held for 0.7 to 0.9 seconds in both builds where a clip shows a loading state.

Full-screen versions are in [`video/`](video), still frames in [`stills/`](stills).

## Rules

- Movement shows where something went or which way you are going. Lists that reorder completely fade instead.
- Entrances take 0.15 to 0.28 seconds on one shared curve. Exits are shorter.
- Every movement mirrors in Hebrew.
- With "reduce motion" on, movement goes away. Short fades and colour changes stay.
- Nothing waits for an animation. Buttons work, and leaving items are out of reach of clicks and screen readers at once.

## Everywhere

| What | Before | After |
| --- | --- | --- |
| Buttons, pills, menu rows, icon buttons | Most had no pressed state | All shrink slightly while pressed |
| Buttons waiting for the server | Turned grey | The label gives way to a spinner after 0.15 seconds. Width and accessible name stay the same |
| Menus, popovers, tooltips | Vanished on close | Fade and shrink back to where they came from |
| Checkboxes and radios | Browser default | The check wipes in, the radio dot grows |
| Segmented controls | The selection jumped | The selection slides |
| Chips | Appeared and vanished, the rest jumped | Enter and leave, the rest close the gap |
| Form errors | Popped in | Ease in, and the form shakes once on a failed submit |
| Theme and language | Hard cut | Cross-fade |

## Navigation

The pill slides to the page you picked. Labels no longer shift their neighbours when they turn bold, so the bar is a few pixels wider.

![Navigation](gif/nav.gif)

On phones:

![Navigation on a phone](gif/mobile.gif)

[Desktop video](video/nav.mp4) · [Phone video](video/mobile.mp4) · [Theme video](video/theme.mp4) · [Menus video](video/menu.mp4)

## Sign in

The button shows progress, then the form shakes when the password is wrong.

![Sign in](gif/login.gif)

[Video](video/login.mp4)

## Home

The underline slides between tabs and the new list fades in. The counts at the top roll when they change. Answering the last card updates its count the same way.

![Tabs](gif/tabs.gif)

[Video](video/tabs.mp4)

Choosing a system or tag fades the new list in.

![Filters](gif/filter.gif)

[Video](video/filter.mp4)

Answering a card shows progress on the button you pressed, and the other buttons dim until the server answers.

![Answering a card](gif/deck.gif)

[Video](video/deck.mp4)

## Calendar

Months and weeks slide in from the side you are heading to. Month and Week share one sliding selection. Day cells respond to a press.

![Calendar](gif/calendar.gif)

[Video](video/calendar.mp4) · [Hebrew, dark](video/hebrew.mp4)

## Planning a downtime

Steps move forward or back, sideways on phones. Finished steps draw their check and fill the line to the next one. A step with missing fields shakes instead of moving on.

![Planner steps](gif/planner.gif)

Systems enter, leave and close up.

![Affected systems](gif/systems.gif)

[Steps video](video/planner.mp4) · [Systems video](video/systems.mp4)

## Downtime page

Approving turns the buttons into your answer, the count rolls, the bar fills and the status badge changes colour and icon in place.

![Approve](gif/approve.gif)

A new comment opens its own space and stays tinted for a moment.

![Comment](gif/comment.gif)

[Approve and decline video](video/approve.mp4) · [Comment video](video/comment.mp4)

Sending an approval email again shows progress on the envelope you pressed. Rescheduling or postponing moves the new dates in.

![Send again](gif/resend.gif)

[Send again video](video/resend.mp4) · [Postpone video](video/postpone.mp4)

Also on this page: "Read more" and the collapsible groups open by height, and long lists page in the direction you go.

## Approval link from email

The question becomes the answer, and the check draws itself.

![Approval page](gif/email.gif)

[Video](video/email.mp4)

## Settings

![Settings](gif/settings.gif)

Severity levels trade places when you move one.

![Severity levels](gif/severity.gif)

Adding a level shows progress while it saves. New and removed levels enter and leave, and the rest close up. Renaming or recolouring one confirms with "Saved".

![Adding and removing a level](gif/levels.gif)

[Add and remove video](video/levels.mp4) · [Settings video](video/settings.mp4) · [Severity video](video/severity.mp4)

## Users and groups

Sorting users fades the new order in and turns the arrow. Group members leave the list and the rest close up. Changing page, role or page size fades the rows in.

Searching the directory for people or Outlook groups shows progress inside the search box.

![Directory search](gif/search.gif)

[Search video](video/search.mp4)

[Users video](video/users.mp4)
