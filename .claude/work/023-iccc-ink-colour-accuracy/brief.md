# Brief: measure text colour accurately

Status: active

Tier: 1

## Request

Tim approved fixing the colour measurement on 2026-12-10. Anti-aliased edge pixels are averaged into the text colour, so contrast is under-reported.

## Evidence

Test image: Arial on white, measured with `src/core/contrast.js` on main.

- Black `#000000`, 48 px: true ratio 21.00. `regionContrast` gives 16.53; `worstStripContrast` gives 13.85 (ink `#2C2C2C`).
- Grey `#999999`, 32 px: true ratio 2.85. `regionContrast` gives 2.53; `worstStripContrast` gives 2.39 (ink `#A7A7A7`).

## Scope

Read the ink colour from the strongest pixels of the ink cluster. `deepestInk` already does this for the band retry only. Work in `src/core/contrast.js` and its tests.

## Out of scope

- OCR engine, text detection and box handling.
- The Content Security Policy error from OpenCV (investigated, harmless).
- Pass and fail thresholds, report layout and copy.

## Risk and rollback

The main risk is hiding a real failure by reading ink as darker than it is, especially on gradients, ribbons or multi-colour text. Existing fixtures in `src/core/` must still catch their failures. Rollback is reverting the pull request.

## Definition of done

- A test with anti-aliased text of known colour, on light and dark backgrounds, shows the measured ink close to the true colour, including text near the 4.5 and 7 thresholds.
- No text whose true ratio fails a threshold is reported as passing it in those tests.
- All tests and lint pass. Any changed expectation in an existing test is listed with before and after values and a reason.
- `version` bumped in `package.json` and `package-lock.json`.
- Pull request opened, not merged.
