# Questions: 024 large text rule

## Q-ICCC1: How should the app learn the screenshot's scale?

A screenshot from a high resolution screen holds two or three image pixels for each on-screen pixel, so text can be judged larger than it is.

- A: Add a "screenshot scale" choice (1x, 2x, 3x), with a best guess already selected. (Recommended)
- B: Always judge every text as normal size, using the stricter thresholds.
- C: Leave it assuming 1x.
