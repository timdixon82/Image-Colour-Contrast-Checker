# Brief: fix the large text rule, then mid-range colours

Status: active

Tier: 1

## Request

Tim chose this on 2026-12-11 as the follow-up to pull request 117.

## Problem

1. `thresholdsFor()` in `src/core/contrast.js` treats any OCR box at least 24 px high as large text. Boxes are padded: measured boxes were 14 to 36 px for 23 px fonts and 17 to 37 px for 24 px fonts. Small text can therefore get the easier thresholds.
2. Because of that, pull request 117 only uses the accurate ink colour when the ratio is under 3, or 7 and over. Text between 3 and 7 still reads low: `#767676` at 24 px reads 3.13 (true 4.54); `#595959` reads 3.92 (true 7.00).

## Scope

Judge text size from something better than box height, for example the height of the glyph ink inside the box. When in doubt, treat text as normal size (the stricter thresholds). Then use the accurate ink colour for ratios, verdicts and the derived checks where it is safe.

## Out of scope

- OCR engine, text detection and box handling. Text read must be identical.
- The WCAG threshold numbers themselves.
- The merged-pair `required` bug Carol found (recorded as a separate task).

## Risk and rollback

Verdicts will change on real images. The risk is a false pass. Rollback is reverting the pull request.

## Definition of done

- Fonts under 24 px are never treated as large in tests across several fonts and sizes.
- Mid-range ratios are close to true values, with no pass reported where the true ratio fails.
- OCR, detection and box code unchanged.
- Verdict changes against main are listed in the pull request with the reason for each kind.
- If this cannot be done without false passes, say so with numbers and open no change to behaviour.
- All tests and lint pass, version bumped, pull request opened, not merged.
