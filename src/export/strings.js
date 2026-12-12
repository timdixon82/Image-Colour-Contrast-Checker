/**
 * Shared user-facing strings for all report outputs (web, PDF, Markdown).
 * Edit here once; PDF and Markdown stay in sync automatically.
 *
 * @module export/strings
 */

export const APP_NAME = 'Image Colour Contrast Checker';

export const SITE_URL = 'https://image-colour-contrast-checker.timdixon.net';

export const THRESHOLDS_FOOTER =
  'WCAG = Web Content Accessibility Guidelines; APCA = Advanced Perceptual Contrast Algorithm; CVD = Colour Vision Deficiency. '
  + 'Contrast thresholds — AA: 4.5:1 normal / 3:1 large text · '
  + 'AAA: 7:1 normal / 4.5:1 large text. '
  + 'Large text is judged from the height of the letters, after dividing by the image scale of each image; when in doubt it counts as normal text. '
  + 'Detected via PaddleOCR PP-OCRv4.';

export const DISCLAIMER_TEXT =
  'This report is generated automatically to help speed up accessibility review. '
  + 'Results are indicative only — manual verification is required before '
  + 'citing for formal WCAG compliance.';

/** The image scale control on each image, and the line reports print. */
export const DENSITY_OPTIONS = [
  { value: 1, label: '1x: standard screen' },
  { value: 2, label: '2x: Mac or high resolution' },
  { value: 3, label: '3x: recent phone or print page' }
];
export const DENSITY_LABEL = 'Image scale';
export const densityLabelSuffix = (filename) => ` for ${filename}`;
/** Under the dropdown, not inside it: a closed dropdown cuts long text off on a phone. */
export const densitySource = (scale, fromFile) => `${fromFile ? 'From the file' : 'Best guess'}: ${scale}x`;
/** Fixed text in place of the dropdown when the file itself states the scale. */
export const densityFromFile = (scale) => `${scale}x, read from the file`;
export const DENSITY_CHANGE_LABEL = 'Change';
/** Spoken after "Change". */
export const densityChangeSuffix = (filename) => ` image scale for ${filename}`;
export const DENSITY_HELP =
  'Not sure? Choose the higher number. It is stricter. '
  + 'For print images, such as posters or A4 pages, check this setting and choose 3x: a lower number can pass small text as large.';
export const DENSITY_SET_ALL_LABEL = 'Set all to';
export const DENSITY_SET_ALL_PROMPT = 'Choose an image scale';
export const densitySetAll = (scale) => `Image scale for every image is now ${scale}x.`;
export const densityLine = (scale) => `Image scale used: ${scale}x`;
export const densityChanged = (filename, scale, summary) =>
  `Image scale for ${filename} is now ${scale}x. Results updated. ${summary}`;

/** The step flow: choosing files, and the progress of each image. */
export const chosenCount = (n) => `${n} ${n === 1 ? 'image' : 'images'} chosen`;
export const REMOVE_LABEL = 'Remove';
/** Spoken after "Remove"; the number keeps two files with one name apart. */
export const removeSuffix = (filename, number) => ` ${filename}${number ? `, number ${number}` : ''}`;
export const fileRemoved = (filename, left) =>
  `${filename} removed. ${left} ${left === 1 ? 'image' : 'images'} left.`;
export const notImages = (names) => (names.length === 1
  ? `${names[0]} is not an image, so it was not added.`
  : `${joinWords(names)} are not images, so they were not added.`);
export const queueStatus = (filename, stage) => `${filename}: ${stage}`;
export const DROP_WHILE_BUSY = 'Images are still being read, so nothing was added. Try again when they are done.';
export const DROP_ON_RESULTS = 'Nothing was added. Go to step 1, Choose images, to add more.';
/** The step buttons: the note on a step that cannot be opened, and why. */
export const STEP_NOT_READY   = 'not ready';
export const STEP_OUT_OF_DATE = 'out of date';
export const STEPS_BUSY  = 'Images are being worked on. The steps unlock when that is done.';
export const NEED_FILES  = 'Choose at least one image first.';
export const NEED_CHECK  = 'Press Check images on step 2 first.';
export const STALE_RESULTS = 'Your files or settings changed. Old results are hidden until you press Check images.';
export const RESULTS_CURRENT = 'Your results are current again. Step 3 is open.';
export const filesAdded = (n, next) => `${chosenCount(n)}.${next ? ' Press Continue when ready.' : ''}`;
/** Each image's heading on the results step, and the button that explains a check. */
export const resultsFor = (filename) => `Results for ${filename}`;
export const ABOUT_LABEL = 'About';

/** The per-pair text size control, the note beside it, and the lines reports print. */
export const SIZE_CHOICES = [
  { value: 'large',    label: 'Large: 24 px or more' },
  { value: 'small',    label: 'Small: under 24 px' }
];
/** Shown once above each table of colour pairs; reports leave out the advice on the control. */
export const SIZE_DETECTED = 'Text size is detected by OCR (text recognition) and may be wrong.';
const SIZE_MEANS    = 'Large means 24 px or more, or 18.66 px or more if bold.';
export const SIZE_NOTE =
  `${SIZE_DETECTED} Your choice applies to every text item in that colour pair. `
  + `Set large only if all of them are large. ${SIZE_MEANS}`;
export const REPORT_SIZE_NOTE = `${SIZE_DETECTED} ${SIZE_MEANS}`;
const sizeWord = (large) => (large ? 'large' : 'small');
export const effectiveLarge = (p) => (p.sizeChoice === 'large' || p.sizeChoice === 'small') ? p.sizeChoice === 'large' : p.detectedLarge;
export const isOverridden = (p) => p.sizeChoice === 'large' || p.sizeChoice === 'small';
/** The override status shown on screen and in reports. */
export const sizeStatus = (p) => isOverridden(p)
  ? `Manual override (detected: ${sizeWord(p.detectedLarge)})`
  : 'Detected from the image';
/** A report's size words for one pair: the choice shown on screen, and any override. */
export const sizeLine = (p) =>
  SIZE_CHOICES.find((o) => o.value === sizeWord(effectiveLarge(p))).label
  + (isOverridden(p) ? `. ${sizeStatus(p)}` : '');
/** Label for a result that passes only because of the size set by hand; level is 'AA' or 'AAA'. */
export const sizeFlippedNote = (level) =>
  ` This ${level} pass depends on the text size you set; it fails at the detected size.`;
export const sizeChanged = (p, summary, depends = false) =>
  `Text size for ${p.fgHex} on ${p.bgHex} is now ${sizeWord(effectiveLarge(p))} text. ${sizeStatus(p)}. Results updated. ${summary}`
  + (depends && !summary.includes(DEPENDS_ON_SIZE) ? `. ${DEPENDS_ON_SIZE}.` : '');

/** Headings, columns and cells of the results screen. */
export const REPORT_TITLE = 'Image Colour Contrast Audit';
export const SUMMARY_HEADING = 'Summary';
export const IMAGES_HEADING = 'Results for each image';
export const PAIRS_HEADING = 'Colour combinations';
export const SUMMARY_COLUMNS = ['Image', 'WCAG AA', 'WCAG AAA', 'Advanced checks'];
export const PAIR_COLUMNS = ['Colours', 'Text and size', 'WCAG AA', 'WCAG AAA', 'Advanced checks'];
/** Result cell ids, in the column order of both tables. */
export const RESULT_COLUMN_IDS = ['wcag-aa', 'wcag-aaa', 'advanced'];
export const NOT_RUN = 'Not run';
export const NO_TEXT = 'No text detected';
export const DEPENDS_ON_SIZE = 'Depends on your text size';
export const RESULT_LABEL = 'Result:';
export const CHECK_COLUMNS = ['Check', 'Value', 'Status', 'What it means'];
export const CHECKS_HEADING = 'What the checks mean';
export const textColourLabel = (hex) => `Text ${hex}`;
export const backgroundLabel = (hex) => `Background ${hex}`;
/** A report's heading for one pair; `twin` works as for the button name. */
export const pairHeading = (p, twin = false) =>
  `${textColourLabel(p.fgHex)} on ${p.bgHex}, ${sizeWord(effectiveLarge(p))} text`
  + (twin && isOverridden(p) ? `, detected ${sizeWord(p.detectedLarge)}` : '');
/*
 * Two rows can share both colours (one small text, one large). `twin` adds the
 * detected size where needed so their controls never sound the same.
 */
export const pairButtonName = (p, twin = false) =>
  `${textColourLabel(p.fgHex)} ${backgroundLabel(p.bgHex)}, ${sizeWord(effectiveLarge(p))} text`
  + (twin && isOverridden(p) ? `, detected ${sizeWord(p.detectedLarge)}` : '');
export const sizeControlLabel = (p, twin = false) =>
  `Text size for ${p.fgHex} on ${p.bgHex}` + (twin ? `, detected ${sizeWord(p.detectedLarge)}` : '');
export const textItems = (n) => `${n} text ${n === 1 ? 'item' : 'items'}`;
export const CLIP_CAPTION = 'Where this combination appears in the image';
export const CB_SIM_HEADING = 'Colour-blindness simulation';
export const CB_SIM_NOTE = 'How this image may appear to viewers with the most common colour-vision deficiencies.';
export const cbSimAlt = (filename, t) => `${filename} simulated for ${t.label} (${t.note})`;
export const clipAlt = (p) => `${CLIP_CAPTION}: text ${p.fgHex} on ${p.bgHex}`;
export const previewAlt = (filename) => `Preview of ${filename}`;
export const cbSimSummary = (filename) => `Show the simulations for ${filename}`;

/** Links to the two outside checkers, in the expanded detail. */
export const CHECK_ELSEWHERE = 'Check elsewhere';
export const WEBAIM_LABEL = 'WebAIM';
export const webaimCheckerUrl = (fgHex, bgHex) =>
  `https://webaim.org/resources/contrastchecker/?fcolor=${fgHex.slice(1)}&bcolor=${bgHex.slice(1)}`;
/** Spoken name of a checker link: starts with the visible text (WCAG 2.5.3). */
export const checkerLinkName = (tool, p, newWindow = true) =>
  `${tool === WEBAIM_LABEL ? 'WebAIM Contrast Checker' : tool}, text ${p.fgHex} on ${p.bgHex}`
  + (newWindow ? ', opens in new window' : '');

/**
 * Colour-vision deficiencies simulated for every image, in display order.
 * Shared by the web report, PDF and Markdown so the labels stay in sync.
 * `key` matches the matrices in core/colour-vision.js.
 */
export const CVD_TYPES = [
  { key: 'deuteranopia',  label: 'Deuteranopia',  note: 'green-blind' },
  { key: 'protanopia',    label: 'Protanopia',    note: 'red-blind' },
  { key: 'tritanopia',    label: 'Tritanopia',    note: 'blue-blind' },
  { key: 'achromatopsia', label: 'Achromatopsia', note: 'total colour-blindness' }
];

/**
 * Builds the deep link to one check's entry in the on-page "What the checks
 * mean" section. The `id` matches a check id from export/checks.js.
 */
export const checkInfoUrl = (id) => `${SITE_URL}/#check-info-${id}`;

const VESTIBULAR_CHECKER_BASE = 'https://vadchecker.com/tool/';
const HEX6 = /^#?([0-9a-f]{6})$/i;

/**
 * Builds the VADChecker (Tas's Vestibular Accessible Design Checker) link for
 * one colour pair. `txt` is the text colour, `bg` the background, both hex
 * without the hash. Falls back to the bare tool URL if either value is not a
 * 6-digit hex colour.
 * @param {string} fgHex
 * @param {string} bgHex
 * @returns {string}
 */
export function vestibularCheckerUrl(fgHex, bgHex) {
  const fg = HEX6.exec(String(fgHex ?? ''));
  const bg = HEX6.exec(String(bgHex ?? ''));
  if (!fg || !bg) return VESTIBULAR_CHECKER_BASE;
  return `${VESTIBULAR_CHECKER_BASE}?txt=${fg[1].toLowerCase()}&bg=${bg[1].toLowerCase()}`;
}

/** Visible text of the VADchecker link. */
export const VESTIBULAR_CHECKER_BRAND_LABEL = 'VADchecker';

/**
 * The six checks a visitor can switch on or off, in display order. `id` matches
 * pairChecks() in checks.js (a test guards that). `phrase` is the wording used
 * inside a sentence, `label` the wording on the checkbox.
 */
export const CHECK_OPTIONS = [
  { id: 'wcag-aa',    label: 'WCAG AA',       phrase: 'WCAG AA',       hint: 'The standard contrast ratio: 4.5 to 1 for normal text, 3 to 1 for large text.' },
  { id: 'wcag-aaa',   label: 'WCAG AAA',      phrase: 'WCAG AAA',      hint: 'The stricter contrast ratio: 7 to 1 for normal text, 4.5 to 1 for large text.' },
  { id: 'apca',       label: 'APCA',          phrase: 'APCA',          hint: 'A newer measure of how readable the text looks.' },
  { id: 'cvd',        label: 'Colour vision', phrase: 'colour vision', hint: 'Whether the contrast holds for people with colour blindness.' },
  { id: 'vestibular', label: 'Vestibular',    phrase: 'vestibular',    hint: 'Whether very saturated colour pairs could cause dizziness or shimmer.' },
  { id: 'cognitive',  label: 'Cognitive',     phrase: 'cognitive',     hint: 'Whether the text may be hard to read for people with reading or attention difficulties.' }
];

/** Plain-words list: "A", "A and B", "A, B and C". */
const joinWords = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

/** The names of the checks in a list of ids, in plain words ("WCAG AA and APCA"). */
export const checkNames = (ids) =>
  joinWords(CHECK_OPTIONS.filter((o) => ids.includes(o.id)).map((o) => o.phrase));

/**
 * The scope statement every report opens with: exactly what was checked.
 * @param {string[]} ids   the check ids that were run
 * @param {boolean} [many] true when the report covers more than one image
 */
export function scopeSentence(ids, many = false) {
  const what = many ? 'the images' : 'the image';
  if (ids.length >= CHECK_OPTIONS.length) return `This report checks ${what} for all six checks.`;
  return `This report checks ${what} for ${checkNames(ids)} only.`;
}

/** Names for a pass claim: one check reads "WCAG AA only", two or more read "A and B". */
export const namesForPass = (ids) => checkNames(ids) + (ids.length === 1 ? ' only' : '');

/** The scope text after a Pass on a run with fewer than six checks: "Pass: WCAG AA only". */
export const passNote = (ids) => namesForPass(ids);

/** The run checks short of a pass, each named: "Fail: WCAG AAA. Needs review: APCA". */
export const shortfall = (failed, review) =>
  [failed.length ? `Fail: ${checkNames(failed)}` : '', review.length ? `Needs review: ${checkNames(review)}` : '']
    .filter(Boolean).join('. ');

/**
 * Result sentence for a reduced run: which checks pass, fail and need review,
 * each named. A pass never appears without the checks it covers.
 */
export const splitWithScope = (passed, failed, review) => {
  const rest = shortfall(failed, review);
  return [passed.length ? `Passes: ${namesForPass(passed)}.` : '', rest ? `${rest}.` : '']
    .filter(Boolean).join(' ');
};

const fail = (n) => (n === 1 ? 'fails' : 'fail');
const images = (n) => `${n} ${n === 1 ? 'image' : 'images'}`;

/** WCAG line counts when some pairs pass AA but fail AAA. `aa` is the AA failures. */
export const aaaFailBits = (aa, aaaOnly) => (aa
  ? [`${aa} ${fail(aa)} WCAG AA`, `${aaaOnly} more ${fail(aaaOnly)} WCAG AAA`]
  : [`${aaaOnly} ${fail(aaaOnly)} WCAG AAA`]);

/** Heading and lines for images that could not be checked. */
export const failedHeading = (n) => `${images(n)} could not be checked`;
export const failedItem = (filename, reason) => `${filename}: ${reason}`;

/**
 * The end-of-batch announcement. `lead` is the check id the verdict is stated
 * against (null when no WCAG check ran); the counts are images.
 */
export function batchAnnouncement({ checked, noText, lead, leadFails, aaaFails, advFails, advReview, review, failed }) {
  const bits = [checked ? `${images(checked)} checked.` : 'No images checked.'];
  if (checked > noText) {
    const what = lead ? checkNames([lead]) : 'the checks that were run';
    bits.push(leadFails ? `${leadFails} ${fail(leadFails)} ${what}.` : `None fail ${what}.`);
    if (aaaFails > leadFails) bits.push(`${aaaFails} ${fail(aaaFails)} WCAG AAA.`);
    if (advFails) bits.push(`${advFails} ${fail(advFails)} Advanced checks.`);
    if (advReview) bits.push(`${advReview} ${advReview === 1 ? 'needs' : 'need'} review on Advanced checks.`);
    if (review) bits.push(`${review} ${review === 1 ? 'needs' : 'need'} review.`);
  }
  if (noText) bits.push(`${noText} ${noText === 1 ? 'has' : 'have'} no text to check.`);
  if (failed) bits.push(`${failed} could not be checked.`);
  if (checked) bits.push('PDF and Markdown reports are ready to download.');
  return bits.join(' ');
}

/** Group summary ending on a reduced run: "all pass WCAG AA only". */
export const groupAllPass = (ids) => `all pass ${namesForPass(ids)}`;

/** The choice of checks on step 2. */
export const ADV_OPTIONS_LEGEND = 'Checks to run';
export const ADV_OPTIONS_INTRO = 'Choose which checks the analysis runs. Everything is on by default. Reports say exactly which checks were run.';
export const SELECT_ALL_LABEL = 'Select all';
export const checksSummary = (n) => (n === 0
  ? 'No checks are on. Turn on at least one check to analyse images.'
  : n >= CHECK_OPTIONS.length ? `All ${CHECK_OPTIONS.length} checks on` : `${n} of ${CHECK_OPTIONS.length} checks on`);
export const CHECKS_BLOCKED = 'No checks are on, so nothing was analysed. Turn on at least one check, then press Check images again.';
export const CHECKS_STORAGE_NOTE = 'Your choices are remembered on this device. Only these choices are stored, never your images.';
