# Planner checks

Chromium ran the production build at 1440 × 900 and 390 × 844. Each run went forward three times, back three times, forward once and then selected Edit. The timing runs used normal motion.

## Frame timing

The table uses a separate run without video capture, CPU throttling or network shaping. Intervals come from requestAnimationFrame during the 340 ms after each click. Long frames are browser long-animation-frame entries of at least 50 ms.

| Width | Interactions | Median interval | 95th percentile | Long frames | Shifts with recent input | Unexpected CLS during steps |
| --- | --- | --- | --- | --- | --- | --- |
| 1440 | 8 | 16.7 ms | 18.4 ms | 0 | 86 | 0.0000 |
| 390 | 8 | 16.7 ms | 16.8 ms | 0 | 85 | 0.0000 |

The browser reports movement of the neighboring steps while a fold changes height. These entries follow the click and are excluded from CLS. The JSON files contain the scroll positions, active heading, frame intervals and observed entries for each interaction.

## Back from Schedule to Details

The MP4 files show the unfinished version on the left and the updated version on the right, played at one quarter speed. On mobile the original page jumped from 577 px to 309 px in a single frame when the document shrank. The new form reserves space until the reverse transition ends.

The recordings used a cold cache, Slow 4G and 4× CPU throttling on mobile. Recording under load produced long frames, so the videos are useful for inspecting the sequence of changes rather than judging normal frame timing. The initial page load showed small layout shifts as text settled.

## Attention layout at 1440 × 900

All seven seeded attention cases fit in both languages. These are document heights including page padding. Longer user content can still scroll.

| Example | English before | English after | Hebrew before | Hebrew after |
| --- | --- | --- | --- | --- |
| Declined 25 | 1083 px | 900 px | 1086 px | 900 px |
| Declined 26 | 1044 px | 900 px | 1048 px | 900 px |
| Declined 27 | 1064 px | 900 px | 1068 px | 900 px |
| Declined 28 | 983 px | 900 px | 985 px | 900 px |
| Missing approval 29 | 900 px | 900 px | 900 px | 900 px |
| Missing approval 30 | 972 px | 900 px | 976 px | 900 px |
| Missing approval 31 | 943 px | 900 px | 945 px | 900 px |
