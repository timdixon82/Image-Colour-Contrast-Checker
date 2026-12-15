# Image Colour Contrast Checker: Architecture Guide

The full reference for anyone changing this codebase: module map, data types, pipeline, the rules for each folder, branding tokens, accessibility values, how to add an export format, the service worker and deployment. The short rules agents need on every task are in `CLAUDE.md`. Moved here from `CLAUDE.md` on 2026-11-12 so that file stays short.

## What this project does

Drops images into a browser, runs OCR to find text regions, measures WCAG 2.2 contrast ratios for each colour pair found, and produces a pass/fail accessibility report. Everything runs client-side — no server, no uploads.

## Module map

The codebase is deliberately split into layers. Each layer has one job and one set of dependencies. **Do not collapse them back together.**

```
src/
  core/            Pure logic — no DOM, no browser APIs (safe in Node/workers)
    schema.js      JSDoc type definitions only — no runtime code
    contrast.js    WCAG math primitives
    colour-vision.js Colour-vision-deficiency simulation (Machado 2009 matrices)
    apca.js        APCA contrast math (vendored verbatim from apca-w3 0.1.9)
    perceptual.js  APCA verdict, vestibular saturation, cognitive verdict
    analyse.js     Analysis pipeline: ImageData + OcrWord[] → ReportData
    screenshot-scale.js  Best guess at image pixels per screen pixel
    split-boxes.js Splits an OCR box at a wide ink-free gap (two items in one box)
    upright.js     Turns a tall box on its side so vertical text is measured level

  adapters/        Swappable integrations (one file per engine)
    paddle-ocr.js  PaddleOCR PP-OCRv4 via ONNX Runtime Web
    detect-lines.js  Runs detection and recognition without the library's line join

  render/          Browser canvas utilities — pure drawing, no strings
    canvas.js      makeClip, makePreview, makeThumb, makeSwatch, makeCbSim, sourceDataUrl
    image.js       Image decode, resize and canvas copying

  export/          Report generators — accept AnalysedEntry[], produce files
    strings.js     All user-facing copy: footers, disclaimers, URLs
    checks.js      Shapes a ColourPair into the six display checks (shared)
    pdf.js         Tagged PDF/UA-1 via PDFKit (lib/pdf-ua)
    markdown.js    Markdown with embedded base64 images
    logo.js        The app logo shapes for reports (same as favicon.svg)

  ui/              App-specific DOM components
    dropzone.js    Drag-drop and file-picker
    progress.js    Queue row progress badges
    settings.js    Step 2: image scale selectors and "Set all to"; also the per-card selector
    report-view.js DOM report renderer (verdict cards + image cards)
    check-options.js  Step 2: which of the six checks run
    steps.js       Step buttons, which steps can be opened, stale results, browser history
    glossary.js    "What checks can be performed?": open in place, deep links
    icons.js       Line icons, the round icon button, and open or close in place
    batch-end.js   Which step shows, step 1 file list, failed images, focus on the step heading
    busy-button.js A button that shows it is working while a task runs
    footer.js      The page footer: version and links

  preloader.js     Model download progress (app-level, not shareable)
  main.js          Orchestration only — wires modules together, no logic
  styles.css       All CSS (CSS custom properties for theming)

index.html         The tool itself — includes the static "What checks can be
                   performed?" section (`#check-glossary`)
privacy.html       Privacy statement (Vite multi-page entry)
```

## The data types (src/core/schema.js)

Everything flows through these types. Always check schema.js before creating new data shapes.

```
BBox            { x, y, w, h }  — pixel coordinates in the resized image

OcrWord         { text, score, bbox }  — one detected text box from an OCR adapter:
                  a word, phrase or line, never joined to another box

CvdContrast     { fgHex, bgHex, contrast, pass }
                — one pair's contrast recomputed for one dichromacy

ApcaResult      { lc, status, message }              — APCA perceptual contrast
VestibularResult{ fgSat, bgSat, maxSat, status, message } — saturation / shimmer
CognitiveResult { status, message }                  — derived cognitive verdict

ColourPair      { fgHex, bgHex, contrast, pass, required,
                  passAaa, requiredAaa, examples[], bboxes[],
                  cvd{deuteranopia,protanopia,tritanopia}, cvdRisk,
                  apca, vestibular, cognitive, overall,
                  detectedLarge, sizeChoice, sizeFlipAa, sizeFlipAaa,
                  sizeFlipCvd, sizeFlipCognitive }
                — a unique fg/bg combination merged across the whole image;
                  large and normal text are never merged. Size comes from
                  glyphHeight() and thresholdsFor() in core/contrast.js.
                  `overall` (PASS|WARN|FAIL) rolls up every check.
                  `sizeChoice` (detected|large|small) is the size the user set
                  by hand for the whole pair; it is 'detected' when there is
                  no override, and choosing the detected size clears it.
                  `detectedLarge` keeps what the rule found. Set it with
                  `setPairSize()` in core/analyse.js: every size-dependent
                  result (AA, AAA, colour vision, cognitive, overall) is
                  recomputed from the effective size, as if the detector had
                  returned it; APCA and vestibular do not depend on size.
                  The `sizeFlip*` flags mark a result that passes only because
                  of the choice.

ReportData      { hasText, colourPairs[], unchecked[], verdict, flag, detail, checks[] }
                — the complete analysis result for one image. `checks` lists the
                  check ids that were run (CHECK_IDS in core/analyse.js); a report
                  without it ran all six.

PairAsset       { pair, cropDataUrl?, lineSlices?, cut? }
                — canvas assets built during DOM rendering

CbSimAsset      { key, label, note, dataUrl }
                — one whole-image colour-blindness simulation

AnalysedEntry   { id, filename, report, screenshotScale, scaleSource,
                  previewDataUrl, pairAssets[], uncheckedAssets[], cbSimAssets[],
                  pairOrder[] }
                — everything the export modules need; no DOM or app state
```

`AnalysedEntry` is the contract between the UI layer and the export layer. The export modules (`pdf.js`, `markdown.js`) accept `AnalysedEntry[]` and nothing else.

## The pipeline

```
File/Blob
  └─ render/image.js       decodeAndResize()        → { bitmap, scale }   (step 1)
  └─ render/image.js       bitmapToImageData()      → { canvas, imageData }

ImageBitmap URL
  └─ adapters/paddle-ocr.js  runOcrOnUrl()          → OcrWord[]

ImageData + OcrWord[] + resize scale x screenshot scale  (text size is judged in screen pixels)
  └─ core/analyse.js       analyseImage()           → ReportData
                           (filters OCR words: one letter or digit is enough, so a lone "3" is judged; then splitWordsAtGaps() cuts boxes that span a gap of 3.5 box heights or more.
                            A strip of small text with no solid colour is left out only when other strips read a much
                            darker solid colour and every letter-sized piece under the strip is that colour and its
                            soft edges, so lines and nearby dark words do not hide pale text)

ReportData + sourceCanvas
  └─ ui/report-view.js     renderImageCard()        → DOM + populates entry.pairAssets,
                                                        entry.previewDataUrl, entry.cbSimAssets

AnalysedEntry[]
  └─ export/pdf.js         downloadPdf()            → .pdf file
  └─ export/markdown.js    downloadMarkdown()       → .md file
```

The orchestrator is `main.js`. It runs this pipeline for each file and calls the renderers.

### The three steps

One page, one step shown at a time. Above them are the "What checks can be performed?" button, then a "Steps" navigation of three buttons joined into one full-width bar. `show()` in `main.js` is the only way a step changes: it focuses the step heading (read by screen readers, not drawn), sets the page title and redraws the buttons. Nothing moves on page load, and choosing files does not move on (WCAG 3.2.5).

1. Choose images (`#landing`). Files are decoded and the image scale guessed as they are added (`prepare()`). OCR does not run yet. "Continue" goes to step 2. A dropped file that is not an image is named in `#file-alert`.
2. Settings (`#settings`): image scale per image (the scale, where it came from, and a Change button), one line saying how many checks are on with the six behind "Choose checks", "Check images", then progress. The controls and step buttons are locked while images are checked. A drop here adds the files and stays on the step.
3. Results (`#results`): scope line and the line saying what a pass leaves out, three verdict cards, the download and "Start again" buttons, failed images, the text size note, then a level 3 heading for each image. A drop here adds nothing and says so.

**Stale results (`ui/steps.js`).** `signature()` covers the file ids, each image scale and the checks. `main.js` keeps the signature that made the results in `state.checked`. Step 3 opens only while it matches; otherwise the button reads "out of date" and the results and downloads cannot be reached. Changing back makes them current again. A change of scale on a result card re-judges at once and updates the signature. A text size choice is not in the signature; it updates at once and is kept through a recheck (`entry.sizeChoices`). `entry.detections` is kept, so a recheck does not read an image's text twice.

**History.** `createStepHistory()` keeps one history entry for each step up to the one shown, so the browser's Back goes back one step. Do not add in-page hash links: move focus by script instead, as the skip link and summary links do.

## Rules for editing this codebase

### core/ files
- **No DOM APIs.** No `document`, no `window`, no `HTMLCanvasElement`.
- **No import from render/, ui/, export/, or adapters/.**
- `schema.js` has zero runtime code — only JSDoc `@typedef` blocks.
- `contrast.js` contains pure math. `analyseImage` lives in `analyse.js`, not `contrast.js`.
- Blurred or JPEG text has no solid colour, so `contrast.js` may read it from its stroke centres (`strokeCore`). The guards there (including `paleMarkApart`, which catches a very pale word beside dark text) exist so that grey or pale text still fails: do not loosen one without re-running `contrast.blurred.test.js` and the other ink tests.
- A reading from stroke centres (`estimated`), a small blurred or thin one (`soft`), or a small passing box with a much paler mark apart from its dark text, sets `ColourPair.uncertain`. Screen, both reports and spoken messages mark it; it never changes a verdict. A low-confidence box that passes only by the estimate is listed as unchecked, not dropped.

### adapters/
- Each file exports `getOcr()` and `runOcrOnUrl(url: string): Promise<OcrWord[]>`.
- **Never join boxes.** One colour pair is measured per box, so a box that covers two backgrounds gives a wrong pair and a wrong verdict.
- The OCR library's own `Ocr.detect()` joins every box on the same horizontal midline, across photos and panels. `detect-lines.js` therefore runs detection once, then recognition with one box per call. `paddle-ocr.js` imports the two models from `node_modules/@gutenye/ocr-common/build/` by path, because the package does not export them. After a library upgrade, run `npm run test` (`detect-lines.test.js` uses the real `Recognition` class), then check `npm run dev` and `npm run build` read text. `@gutenye/ocr-common` is pinned to an exact version for the same reason.
- The library turns a tall crop a quarter turn anticlockwise, so bottom-to-top text arrives upside down. `detect-lines.js` reads a tall box both ways up and keeps the surer reading.
- The library stretches the image up to a multiple of 32 pixels before detection and returns boxes in that stretched space. `detect-lines.js` scales them back to image pixels; without that a small box misses its text.
- **No detected box leaves the verdict silently.** The library returns nothing for a box it read with low confidence, so `detect-lines.js` keeps it with no text. `analyseImage()` lists in `report.unchecked` any box with no colour reading, and any box it will not judge as text whose colours would not pass as small text. While that list is not empty the verdict and badges read Incomplete, never Pass, and the screen and both exports name each item.
- To add a new OCR engine, create `src/adapters/my-engine.js` with those two exports. Change the import in `main.js`. Nothing else changes.

### render/
- Every function in `canvas.js` returns `{ canvas: HTMLCanvasElement, dataUrl: string }`.
- `image.js` decodes and resizes images. It lives here because it needs browser canvases, which `core/` may not use.
- No strings. No footers. No brand copy. Pure drawing only.

### export/strings.js
- **This is the single source of truth for all user-facing copy.**
- `THRESHOLDS_FOOTER`, `SITE_URL`, `APP_NAME`, `CVD_TYPES`, the check labels,
  the footer and download messages and `checkInfoUrl()` are defined here.
- Edit here once; PDF and Markdown are always in sync because both import from this file.
- Do not hardcode any of these strings in `pdf.js`, `markdown.js`, or `report-view.js`.

### export/checks.js
- `pairChecks(pair)` shapes one `ColourPair` into the six display checks
  (WCAG AA, WCAG AAA, APCA, CVD contrast, Vestibular, Cognitive). Each check's
  `id` is also its anchor (`#check-info-<id>`) in the static "What checks can be
  performed?" section of `index.html`.
- `overallLine(report)` builds the one-line "N combinations · X fail …" summary.
- The results screen's rules are here too, so they can be tested without a DOM:
  `pairOrder(report)` (fails AA first, then other shortfalls, then passes),
  `rowTone(pair)` (the row and card mark: never `pass` while any run check is
  short of one) and `dependsOnSize(pairs, group)` (a result that relies on a
  hand-set text size, shown as "Depends on your text size").
- The web report, PDF and Markdown all consume these — never rebuild the
  check list in a renderer. A pass that depends on a hand-set text size gets
  `sizeFlippedNote(level)` in its detail here (AA, AAA, CVD and Cognitive rows), so every format shows it.
- `resultCells(report, pair?)` gives the three result cells of a table row and
  `orderedPairs(entry)` the row order. Screen and exports both use them.

### export/ (pdf.js, markdown.js)
- Both accept `AnalysedEntry[]` as defined in `schema.js`, plus the list of
  images that could not be checked (`{ filename, error }`).
- They must not import from `ui/`, `adapters/`, or `render/image.js`.
- File names, error messages and OCR words pass through `esc()` in Markdown,
  including its links, pictures and code marks.
- Reports follow the screen: logo and app name, "Image Colour Contrast Audit",
  scope and pass lines, Summary (the verdict cards as a table), failed images,
  the text size note, Results for each image, What the checks mean. Each image
  has its header table (thumbnail, image scale, results), Colour-blindness
  views, unchecked areas, then Colour combinations: one block per pair, holding
  the picture of its whole line, its row under its own column headings, then
  its checks. Change the screen and both exports together.
- A long line is cut into `lineSlices` (`lineSlices()` in
  `core/split-boxes.js`), so the screen and both exports show all of it legibly.
- A character the PDF font lacks is written as its Unicode number
  (`nameMissingGlyphs()` in `pdf.js`), or the file would fail PDF/UA.
- In the PDF the header table and each pair's row use the same result column
  widths, so results line up. Cell pictures are tagged Figures
  (`cell.image` in `lib/pdf-ua`), and `flow: true` repeats the header row as an
  Artifact on a new page. `tableLayout()` measures a pair's block so it is not
  split across pages. Markdown has the same order, column names and pictures.
- File names, error messages and OCR words are untrusted: escape them in
  Markdown (`esc()`). In the PDF, keep headings with their content using
  `ensureSpace()`, and never let PDFKit break a page inside a Figure.

### ui/report-view.js
- Imports from `render/canvas.js`, `export/strings.js`, `export/checks.js`,
  `core/split-boxes.js`, `ui/settings.js` and `ui/icons.js` only (within the
  project).
- `renderImageCard()` has a side-effect: it populates `entry.previewDataUrl`, `entry.pairAssets` and `entry.cbSimAssets` on the entry object it is passed. This is intentional: the export modules can run after rendering without re-drawing anything.
- `renderSummary()` draws the three verdict cards from `summaryCards()` in
  `export/checks.js`. A Pass reads "Incomplete" while an image could not be
  checked.
- Each image card shows the preview, image scale control, AA, AAA and Advanced
  tiles, "Colour-blindness views" in a native `details` section, then one row per colour pair
  (crop, words, text size, colours, tiles, a details button). The row order
  is fixed per analysis (`entry.pairOrder`), so a size change never moves a row.
- The colours are one generated picture (`makeSwatch()`), so a restyled page
  cannot alter them; the hex values are text beside it. Reports pair them the
  same way: the PDF through the `swatches` cell property in `lib/pdf-ua`,
  Markdown with a small SVG image.
- Each check card has a round "i" button showing the short line from
  `CHECK_OPTIONS`. The full explanations live once, in `index.html`.

### Choosing which checks run
- `CHECK_IDS` and `normaliseChecks()` in `core/analyse.js` name the six checks (`wcag-aa`, `wcag-aaa`, `apca`, `cvd`, `vestibular`, `cognitive`), the same ids `pairChecks()` returns. `analyseImage()` takes the list as its fourth argument (default all six) and stores it on `report.checks`. Every result is still computed for each pair; the list decides what counts and what is shown.
- With AA on, a pair fails the report verdict when it fails AA, as before. With AA off, any failing check that was run counts (`pairFails()`). `overall` counts only the checks that were run.
- `pairChecks`, `pairBadges` and `advancedStatus` take the list as a second argument; `wcagLine` and `advancedLine` read it from the report and return an empty string when none of their checks ran. Renderers skip empty lines and empty groups. There are no "Not run" check rows.
- Image-level results (WCAG AA, WCAG AAA, Advanced checks) come from `imageBadges()` in `export/checks.js`, used by the screen and both exports. Cards, tiles, columns and rows exist only for checks that were run (`resultGroups()`); nothing reads "Not run".
- The results screen and every export open with the same line (`scopeSentence()`): "The following checks have been included: WCAG AA. Not included: WCAG AAA and Advanced checks." or "All checks have been included: ...". A result shown beside its check's name is a plain "Pass". A part-run Advanced group keeps its checks on the pass ("Pass: APCA only"), and results that stand alone stay scoped: `wcagLine()`/`advancedLine()` (announcements) end "all pass WCAG AA only". All the wording is in `export/strings.js`.
- `ui/check-options.js` builds the control, (a polite line saying how many are on, a "Choose checks" button, a fieldset of six checkboxes and an alert line). `main.js` reads the selection once per batch (`state.batchChecks`), so one report has one scope, and "Check images" refuses to start when none is on.
- The selection is remembered in `localStorage` under `iccc-checks` (a JSON list of ids, nothing else). All six on removes the key. Blocked, empty or corrupt storage means all on. The privacy page says so. The service worker and the Content Security Policy needed no change: `localStorage` is not a network request and the policy has no storage rule.

### Manual text size
- Each pair's row has a native select ("Under 24 px", "24 px or more", preselected to the detected size). A status shows, and is linked by `aria-describedby`, only when the user has overridden it. The size note (`RESULTS_SIZE_NOTE`) is shown once above the image cards. `report-view.js` redraws that row and the tiles in place, so focus stays on the select; `main.js` calls `setPairSize()`, announces the result in `#app-status`, and keeps choices for the session only in `entry.sizeChoices`, keyed by `sizeKey()` so they survive an image scale change when the pair is still there. Nothing is stored or uploaded.

### main.js
- Orchestration only. No business logic, no WCAG math, no canvas drawing.
- Keep it thin. If logic is growing here, it belongs in a `core/` or `ui/` module.

## Branding

Tim Dixon Design System, ds-version 2026-12-14a. All tokens live in `src/styles.css`; the canonical values are merged there, so there is no second token file. Colours that are fixed on purpose are listed in [design system colour exceptions](exceptions/design-system-colours.md).

**Brand colours (logo, wordmark and large accents):**
- Brand navy `#0C3B64`: primary accent and filled controls in the Light theme, with light grey text (`--accent-text` `#DDDDDD`), and the logo tile
- Brand orange `#EB9C52`: primary accent in the Dark theme. Do not bring back the retired oranges or the softer tan: `src/brand-orange.test.js` fails if they return.
- Brand sky `#52C7EB`: secondary accent in the Dark theme

In Light and Dark, orange and sky are for large elements, fills and edges only, never small text. Small accent text and links use `--accent-small`.

**Four required themes** — set via `<html data-theme="…">`, set by `public/theme.js`, the first script in `<head>` on both pages:

| Theme | `data-theme` value | Character |
|---|---|---|
| Light | `light` | Vivid brand, light surfaces — WCAG AAA, vestibular WARN on accents |
| Dark | `dark` | Brand orange and sky, deep navy surfaces — WCAG AAA |
| Muted Light | `muted-light` | Desaturated brand, light — text pairs SAFE and PASS |
| Muted Dark | `muted-dark` | Desaturated brand, dark — text pairs SAFE and PASS |

Every surface, component, and export must support all four themes. Never hardcode hex values — use the semantic tokens (`--bg`, `--fg`, `--accent`, `--warm`, `--pass`, `--fail`, `--warn`, etc.) defined in `src/styles.css`.

**Header** — theme-adaptive (`var(--bg-card)`); "Contrast Checker" wordmark uses `var(--accent)` in light themes, `var(--warm)` in dark themes (all large text). Bottom accent line: `linear-gradient(90deg, var(--warm), var(--accent) 70%, transparent)`.

**Theme persistence** — `localStorage["td-theme"]` (the check selection uses its own key, `iccc-checks`); default follows OS `prefers-color-scheme`. The `tdTheme` API (set by `theme.js` before CSS loads) exposes `.set()`, `.get()`, `.toggleMode()`, `.toggleFamily()`.

## Accessibility targets

This tool targets **WCAG 2.2 AAA** for its own UI.

Key colour contrast values — all ≥ 7:1 (WCAG 2.2 AAA) across all four themes:

| Token | Light | Dark | Muted Light | Muted Dark |
|---|---|---|---|---|
| `--fg` | `#272727` | `#E2E7EC` | `#3D444B` | `#D6DCE3` |
| `--fg-muted` | `#46505E` | `#9BBCD4` | `#454D56` | `#98C7D7` |
| `--neutral` | `#46505E` | `#9FB6CC` | `#454D56` | `#C2CCD6` |
| `--pass` | `#125929` | `#8FD3A2` | `#1E5631` | `#A7D9B5` |
| `--fail` | `#8B2020` | `#F0A6A6` | `#812727` | `#E8AFAF` |
| `--warn` | `#544012` | `#DDB84B` | `#56441F` | `#DFC686` |
| `--accent-small` | `#0C3B64` | `#E3C196` | `#234A73` | `#E3C196` |
| `--button-bg` (primary button, skip link fill) | `#0C3B64` | `#EB9C52` | `#234A73` | `#E3C196` |
| `--button-bg-hover` | `#0A3052` | `#EAB583` | `#1F4268` | `#E8D3BA` |

Surfaces: Dark `--bg` `#081526`, `--bg-card` `#0E243F`, `--neutral-bg` `#050C16`, `--warn-bg` `#3A2C0C`. Light `--warn-bg` `#F6E8C8`. Backgrounds stay under 80% HSL saturation in Light and Dark, and under 60% in the Muted themes; `src/theme-contrast.test.js` guards this, the 7:1 text ratios and the 3:1 border ratios.

`--accent-small` is for small accent text and links. In Dark, `--accent` is brand orange, for large elements, fills and edges only.

Status pills use **solid** `--pass-bg` / `--fail-bg` / `--warn-bg` backgrounds so contrast is independent of what is behind them.

`--fg-muted` passes ≥ 7:1 on every surface in all four themes — `--bg-card`, `--neutral-bg`, and `--bg`.

When adding a status colour, verify it ≥ 7:1 on **all three surfaces** (`--bg-card`, `--neutral-bg`, `--bg`) in **all four themes**. The `--neutral-bg` panel is typically the tightest surface.

Other requirements already in place:
- Skip-to-content link at top of `<body>`
- Global `:focus-visible` ring (3 px, offset 3 px)
- Minimum 44 px touch targets on interactive elements (`min-height: 44px`). Every button and expander is at least `--button-height` (3.5rem, 56 px), so buttons match, including when a label takes two lines
- `scope="col"` on all `<th>` elements
- `table-scroll` wrapper on all tables (horizontal scroll on narrow viewports)
- `aria-live` on the model-download status. Processing progress is announced one image at a time in `#app-status`; the queue list itself is not a live region, so it is not re-read in full

Do not remove or weaken any of these.

## Adding a new export format

1. Create `src/export/my-format.js`.
2. Import `AnalysedEntry` types from `../core/schema.js` (JSDoc only).
3. Import strings from `./strings.js`.
4. Import `sourceDataUrl` (or other helpers) from `../render/canvas.js` if you need image data.
5. Export a `downloadMyFormat(entries: AnalysedEntry[], timestamp: string, filename: string)` function.
6. Wire up a button in `index.html` and add the handler to `main.js`.

No other files need to change.

## Version bumping

Every commit that changes behaviour must bump `package.json` → `version`. `package-lock.json` updates automatically on the next `npm install`. Commit both files together.

The current version is the `version` field in `package.json`; bump it on every behavioural change.

## Service worker (`scripts/sw.template.js` -> `public/sw.js`)

A single hand-written service worker, registered by `<script src="sw.js">` in
`index.html`, does two things. The hand-written source is
`scripts/sw.template.js`; `scripts/copy-models.mjs` writes the shipped
`public/sw.js` (gitignored) from it, filling in the runtime folder and cache
name from the installed package versions:

1. **Cross-origin isolation** — injects COOP/COEP headers (the `coi-serviceworker`
   logic) so `crossOriginIsolated` is true and multi-threaded WASM works.
2. **Model caching** — cache-first for any `/models/` or `/ort-<onnxruntime-web
   version>/` request, stored in Cache Storage (`icc-model-cache-ort<ort
   version>-models<ocr-models version>`, derived at build time, so it cannot be
   forgotten on an upgrade). iOS Safari evicts large files from its HTTP cache
   between visits; Cache Storage is durable, so the ~44 MB of models download
   once. The runtime folder is versioned (`public/ort-<version>/`, page code
   gets it as `__ORT_DIR__`) so a returning visitor's older worker, which only
   matches `/ort/`, cannot serve old runtime files to the new page. See
   `scripts/runtime-version.mjs`.

There can only be one service worker per scope, so both jobs live in this file.

## Deployment

GitHub Pages via `.github/workflows/deploy.yml` — every push to `main` builds with Vite and deploys the `dist/` artifact. The live site is:

**https://image-colour-contrast-checker.timdixon.net**

This is the canonical value of `SITE_URL` in `src/export/strings.js`; the PDF and Markdown exports build their check links from it.
