# The Downtime field guide

Make each maintenance window a page in a shared field guide. A little illustrated stamp lands on the page when someone finishes a useful step. A team can see what happened at a glance. Each person can privately collect the stamps they earned.

## A window in four moments

Imagine Noa is preparing a gateway upgrade. Dana is reviewing it, and an external vendor will receive updates.

1. **Plan.** A thin trail connects the existing What and when, What's affected, and Who needs to know sections. As Noa completes a section, its dot becomes a check with a 160 ms spring. The summary becomes a compact boarding pass showing the time, impact, and recipients. Noa can jump back to any section. A pasted external email gets a distinct envelope icon and its full address for a final check.
2. **Send.** After a successful publish, a small paper plane crosses the card and leaves a perforated **Plan shared** stamp. The card settles into “Waiting for Dana · 1 person kept informed.” If any delivery fails, show the affected recipients and a retry action. Only show delivery claims that the server can confirm.
3. **Review.** Dana sees the impact and time first, with Approve and Decline equally easy to find. Either response earns the same **Reviewed** stamp and a brief tactile animation. A decline leaves space for a reason and offers “Change my answer.” Only the first response counts toward the private collection, even if Dana changes it later.
4. **Manage.** Noa sees “1 of 1 responded” beside the actual outcome, with a separate warning if someone declined. The existing activity feed becomes a timeline with the next useful action above it. For a decline, offer rescheduling, a replacement reviewer, and cancellation. Keep overrides deliberate. After completion, an optional handoff note earns **Clean handoff**. A communicated postponement or cancellation earns **Update shared**.

## Make coming back enjoyable

- **Admin dashboard.** Keep urgent work first. Beneath it, show a small strip of recently completed windows. Tap a stamp to open the record or start a copy with a prompt to recheck the dates and people.
- **Approvers.** Once the queue is empty, the last card folds into a quiet “All caught up” illustration. The next scheduled window stays visible.
- **Viewers and informed people.** Offer a personal calendar bookmark and a “What's changed since my last visit” summary. Acknowledging an update only changes the reader's view. It never records an approval.
- **Groups.** A successful sync briefly animates the updated avatars and shows who joined or left. Repeated syncs earn nothing.
- **Personal collection.** A small, optional monthly page shows unique plans shared, reviews completed, and handoffs documented. Give each stamp a different illustration and date. No public ranking, expiring streaks, rewards for speed, or approval-rate targets.

## Visual and interaction rules

Keep the warm paper surfaces and rounded cards. Use dark ink for text, indigo for progress, and a terracotta stamp with an uneven double border and a slight tilt. Reserve operational status colours for actual status. A stamp scales from 110% to 100% in 180 ms, then stays still. Play it only after the server confirms the action. Never replay it on refresh.

Use labels alongside icons, keyboard focus, polite screen-reader announcements, and sufficient contrast. Mirror the trail in Hebrew. Reduced motion shows the final state immediately. Let users hide collectibles without losing workflow feedback.

## Rollout

Start with the three-step trail, recipient preview, and equal feedback for both review decisions. Use existing data and avoid a new points system. Test whether people can identify the impact, recipients, and next action before sending. Then add the timeline and handoff note. Introduce the private collection only if users find the feedback useful.

Measure missed recipients, corrections after publishing, and whether reviewers can explain what they just decided. Ask whether the interface felt pleasant or pressured. Treat any pressure to approve as a reason to change the design.
