# Brief: split detected text boxes at clearly large gaps

Status: active

Tier: 1

## Request

From Tim, 2026-12-11: split a detected text box into separate boxes when there is a clearly large gap between parts of it. Today the OCR can return one wide box that spans two unrelated items, for example two buttons or table columns side by side, and the box is then measured as one item (one pair of colours, one text size).

Design asked for:

- Do it after OCR, in the analysis step (`src/core/analyse.js`, or a new module in `src/core/`). Find ink-free vertical gaps inside a box. Split only on a gap that is clearly wide relative to the text height, with the threshold justified by measurement: gaps between words in one phrase must never split, including justified or letter-spaced text, wide fonts and bold. Never split inside a word.
- Split the box and its text sensibly. If the text cannot be assigned reliably, say how it is handled and how the report shows it. Keep the schema in `src/core/schema.js`; check it before adding fields.
- Required evidence: on the real-box fixtures list every box that now splits and confirm no split inside a phrase; list verdict changes against main with reasons; tests including a justified paragraph and two buttons side by side; no new false passes.

## Out of scope

- The OCR engine, the image sent to OCR, and the OCR filter thresholds.
- The ink colour and text size rules in `src/core/contrast.js` (another agent is changing them); this work does not edit that file.
- Splitting on anything other than vertical ink-free gaps (no splitting by line, no layout analysis).
- Re-running OCR on a split part.
- Schema changes: the parts are ordinary `OcrWord` values.

## Risk and rollback

Verdicts will change on real images: a box that spans two items now yields two readings. The risks are a false split inside a phrase (two readings where one was right, usually harmless because both parts have the same colours) and a false pass (a part reading higher than the truth). The gap rule is conservative on purpose, so a missed split only keeps today's behaviour. Rollback is reverting the pull request; the change is one new module plus one line in `analyseImage`.

## Definition of done

- A box with a gap of at least 3.5 box heights, that also stands out from the other spaces in the box, is split; everything else is unchanged.
- No phrase in the Chrome sweep (8 fonts, regular and bold, 4 sizes, letter spacing up to 0.3 em) splits; justified paragraph lines do not split.
- Every box on the real-box fixtures that now splits is listed in the pull request, with verdict changes against main and reasons.
- No FAIL to PASS change on the fixtures.
- New tests: justified line, letter-spaced line, two buttons side by side, text assignment, real boxes. All tests and lint pass.
- Version bumped in `package.json` and `package-lock.json`; architecture guide updated; pull request opened, not merged.
