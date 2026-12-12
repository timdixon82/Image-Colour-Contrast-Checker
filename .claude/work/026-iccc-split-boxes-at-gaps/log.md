# Log: split boxes at gaps

- 2026-12-11: Brief written, Tier 1. Sean dispatched.
- 2026-12-11: Measured gaps on the real-box fixtures: items that are separate on screen show 4.7 to 10 box heights between them; some real pairs sit at 1.4 to 3.4 and are left whole on purpose.
- 2026-12-11: Measured 1536 generated phrases in real Chrome (8 fonts, regular and bold, 4 sizes, letter spacing 0 to 0.5 em, tight x-height boxes). Threshold 3.0 split one phrase at 0.3 em Courier; 3.5 splits none up to 0.3 em and 3 of 1536 at 0.5 em. Justified paragraph lines peak at 2.8 heights. Chose 3.5 plus a rule that the gap must stand out (3 times the smallest space-sized gap in the box).
- 2026-12-11: Built `src/core/split-boxes.js`, one line in `analyseImage`, tests in `split-boxes.test.js`. Updated the group test in `contrast.realboxes.test.js` to find a label that is now split into words. Version 0.10.0.
- Known limit: a box of exactly two words set with `text-align-last: justify` over a wide column is one wide gap and does split; it looks the same as two items. Three or more single-word items with equal gaps stay whole (they look like a justified line).
- [2026-12-12 01:32:49] subagent completed
- [2026-12-12 01:35:56] subagent completed
- [2026-12-12 02:27:38] subagent completed
