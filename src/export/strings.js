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

/** The image scale control on each image, and the line reports print. */
export const DENSITY_OPTIONS = [
  { value: 1, label: '1x: standard screen' },
  { value: 2, label: '2x: Mac or high resolution' },
  { value: 3, label: '3x: recent phone or print' }
];
export const DENSITY_LABEL = 'Image scale';
export const densityLabelSuffix = (filename) => ` for ${filename}`;
/** Where an image's scale came from, shown after it: "2x, read from the file". */
export const densityNow = (scale, source) => `${scale}x, ${source}`;
export const SCALE_FROM_FILE = 'read from the file';
export const SCALE_GUESSED = 'best guess';
export const SCALE_SET = 'set by you';
export const DENSITY_CHANGE_LABEL = 'Change';
/** Spoken after "Change". */
export const densityChangeSuffix = (filename) => ` image scale for ${filename}`;
export const DENSITY_HELP =
  'Not sure? Pick the higher scale. For posters and A4 pages pick 3x: a lower scale can pass small text as large.';
export const DENSITY_SET_ALL_LABEL = 'Set all to';
export const DENSITY_SET_ALL_PROMPT = 'Choose';
export const densitySetAll = (scale) => `Image scale for every image is now ${scale}x.`;
export const densityLine = (scale, source) => `${DENSITY_LABEL}: ${source ? densityNow(scale, source) : `${scale}x`}`;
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
export const PDF_BUSY_LABEL = 'Preparing PDF';
export const PDF_STARTED    = 'Preparing the PDF report.';
export const PDF_READY      = 'PDF report ready. Downloading.';
export const pdfFailed      = (reason) => `Could not generate PDF: ${reason}`;
export const STALE_RESULTS = 'Your files or settings changed. Old results are hidden until you press Check images.';
export const RESULTS_CURRENT = 'Your results are current again. Step 3 is open.';
export const filesAdded = (n, next) => `${chosenCount(n)}.${next ? ' Press Continue when ready.' : ''}`;
/** The step names, for the page title. */
export const stepTitle = (step, name) => `Step ${step} of 3: ${name}`;

/** The per-pair text size control, the note beside it, and the lines reports print. */
/** Reports print these once, above the images. */
export const SIZE_DETECTED = 'Text size is detected by OCR (text recognition) and may be wrong.';
const SIZE_MEANS    = 'Large means 24 px or more, or 18.66 px or more if bold.';
export const REPORT_SIZE_NOTE = `${SIZE_DETECTED} ${SIZE_MEANS}`;
const sizeWord = (large) => (large ? 'large' : 'small');
export const effectiveLarge = (p) => (p.sizeChoice === 'large' || p.sizeChoice === 'small') ? p.sizeChoice === 'large' : p.detectedLarge;
export const isOverridden = (p) => p.sizeChoice === 'large' || p.sizeChoice === 'small';
/** The override status shown on screen and in reports. */
export const sizeStatus = (p) => isOverridden(p)
  ? `Manual override (detected: ${sizeWord(p.detectedLarge)})`
  : 'Detected from the image';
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
/** The fixed columns of each report table; a result column follows for each group that was run. */
export const IMAGE_COLUMNS = ['Image', 'File'];
export const PAIR_COLUMNS = ['Picture', 'Text', 'Text size', 'Colours'];
export const UNCHECKED_COLUMNS = ['Picture', 'Area', 'Colours'];
export const NO_TEXT = 'No text detected';
export const DEPENDS_ON_SIZE = 'Depends on your text size';
/** Beside the colours of a pair that is less certain, with a warning triangle. */
export const UNCERTAIN_NOTE = 'Estimate: small or blurred text. Check by hand.';
/** Under a pass for an image, or for all of them, that includes such a pair. */
export const ESTIMATE_DEPENDS = 'Relies on an estimate. Check by hand.';
/** Said in a spoken summary that also reports a fail, so the note is not heard as part of it. */
export const PASS_ESTIMATE = 'A pass relies on an estimate. Check by hand.';
export const WARNING_ALT = 'Warning';
export const CHECK_COLUMNS = ['Check', 'Value', 'Status', 'What it means'];
export const CHECKS_HEADING = 'What the checks mean';
export const textColourLabel = (hex) => `Text ${hex}`;
export const backgroundLabel = (hex) => `Background ${hex}`;
/** A report's heading for one pair; `twin` works as for the button name. */
export const pairHeading = (p, twin = false) =>
  `${textColourLabel(p.fgHex)} on ${p.bgHex}, ${sizeWord(effectiveLarge(p))} text`
  + (twin && isOverridden(p) ? `, detected ${sizeWord(p.detectedLarge)}` : '');
/** Said after a row picture that stops before the end of its line. */
export const CROP_CUT_HIDDEN = 'Picture shows only the start of this line.';
/* The pictures that open: each button's name, and the alt text of what it shows. */
export const showLine = (words) => `Show the whole line: ${words}`;
export const wholeLineAlt = (words) => `The whole line: ${words}`;
export const showArea = ({ text }, i) => `Show the whole of area ${i + 1}${text ? `: may read "${text}"` : ''}`;
export const wholeAreaAlt = ({ place }) => `The whole area near the ${place} that could not be checked`;
export const showPicture = (filename) => `Show the whole picture: ${filename}`;
export const wholePictureAlt = (filename) => `The whole of ${filename}`;
/** A report's heading over one pair's checks, which the screen keeps behind a button. */
export const pairBlockHeading = (pair, words) => `${words}. ${pair}`;
/** Said in the PDF when its font has no shape for a character that was read. */
export const MISSING_GLYPH_NOTE = 'The PDF font cannot show some characters. Each of those is written as its Unicode number in square brackets, for example [U+2605] for a star.';
export const cbSimAlt = (filename, t) => `${filename} simulated for ${t.label} (${t.note})`;
export const previewAlt = (filename) => `Preview of ${filename}`;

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
  { id: 'wcag-aa',    label: 'WCAG AA',       phrase: 'WCAG AA',       hint: 'Contrast of 4.5 to 1, or 3 to 1 for large text.' },
  { id: 'wcag-aaa',   label: 'WCAG AAA',      phrase: 'WCAG AAA',      hint: 'Stricter: 7 to 1, or 4.5 to 1 for large text.' },
  { id: 'apca',       label: 'APCA',          phrase: 'APCA',          hint: 'A newer measure of how readable text looks. Not a WCAG requirement.' },
  { id: 'cvd',        label: 'Colour vision', phrase: 'colour vision', hint: 'Contrast for people with colour blindness.' },
  { id: 'vestibular', label: 'Vestibular',    phrase: 'vestibular',    hint: 'Strong colours that may cause dizziness or shimmer.' },
  { id: 'cognitive',  label: 'Cognitive',     phrase: 'cognitive',     hint: 'Strain for people with reading or attention difficulties.' }
];
export const checkHint = (id) => CHECK_OPTIONS.find((o) => o.id === id).hint;

/** Plain-words list: "A", "A and B", "A, B and C". */
const joinWords = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

/** The names of the checks in a list of ids, in plain words ("WCAG AA and APCA"). */
export const checkNames = (ids) =>
  joinWords(CHECK_OPTIONS.filter((o) => ids.includes(o.id)).map((o) => o.phrase));

/**
 * The checks matching `keep`, named in plain words. The four Advanced checks
 * read as their group name when all of them match.
 */
const listed = (keep) => {
  const wcag     = CHECK_OPTIONS.filter((o) => o.id.startsWith('wcag') && keep(o.id));
  const advanced = CHECK_OPTIONS.filter((o) => !o.id.startsWith('wcag'));
  const picked   = advanced.filter((o) => keep(o.id));
  return joinWords([
    ...wcag.map((o) => o.phrase),
    ...(picked.length === advanced.length ? ['Advanced checks'] : picked.map((o) => o.phrase))
  ]);
};

/**
 * The line at the top of the results and of every report: what was and was not checked.
 * @param {string[]} ids  the check ids that were run
 */
export function scopeSentence(ids) {
  const included = listed((id) => ids.includes(id));
  return ids.length >= CHECK_OPTIONS.length
    ? `All checks have been included: ${included}.`
    : `The following checks have been included: ${included}. Not included: ${listed((id) => !ids.includes(id))}.`;
}

/** Names for a pass claim: one check reads "WCAG AA only", two or more read "A and B". */
export const namesForPass = (ids) => checkNames(ids) + (ids.length === 1 ? ' only' : '');

/** The scope text after a Pass on a part-run Advanced group: "Pass: APCA only". */
export const passNote = (ids) => namesForPass(ids);

const fail = (n) => (n === 1 ? 'fails' : 'fail');
const images = (n) => `${n} ${n === 1 ? 'image' : 'images'}`;

/** WCAG line counts when some pairs pass AA but fail AAA. `aa` is the AA failures. */
export const aaaFailBits = (aa, aaaOnly) => (aa
  ? [`${aa} ${fail(aa)} WCAG AA`, `${aaaOnly} more ${fail(aaaOnly)} WCAG AAA`]
  : [`${aaaOnly} ${fail(aaaOnly)} WCAG AAA`]);

/** Heading and lines for images that could not be checked. */
export const failedHeading = (n) => `${images(n)} could not be checked`;
export const failedItem = (filename, reason) => `${filename}: ${reason}`;
/** Step 2's line for a file that cannot be read. */
export const failedImage = (filename, reason) => `${filename} cannot be opened and will not be checked. ${reason}`;

/**
 * The end-of-batch announcement. `lead` is the check id the verdict is stated
 * against (null when no WCAG check ran); the counts are images.
 */
export function batchAnnouncement({ checked, noText, unchecked = 0, withText, lead, leadFails, aaaFails, advFails, advReview, review, failed, estimated = false }) {
  const bits = [checked ? `${images(checked)} checked.` : 'No images checked.'];
  if (withText) {
    const what = lead ? checkNames([lead]) : 'the checks that were run';
    const none = unchecked ? `None of the checked text fails ${what}.` : `None fail ${what}.`;
    bits.push(leadFails ? `${leadFails} ${fail(leadFails)} ${what}.` : none);
    if (estimated) bits.push(leadFails ? PASS_ESTIMATE : ESTIMATE_DEPENDS);
    if (aaaFails > leadFails) bits.push(`${aaaFails} ${fail(aaaFails)} WCAG AAA.`);
    if (advFails) bits.push(`${advFails} ${fail(advFails)} Advanced checks.`);
    if (advReview) bits.push(`${advReview} ${advReview === 1 ? 'needs' : 'need'} review on Advanced checks.`);
    if (review) bits.push(`${review} ${review === 1 ? 'needs' : 'need'} review.`);
  }
  if (unchecked) bits.push(`${unchecked} ${unchecked === 1 ? 'has' : 'have'} text that could not be checked.`);
  if (noText) bits.push(`${noText} ${noText === 1 ? 'has' : 'have'} no text to check.`);
  if (failed) bits.push(`${failed} could not be checked.`);
  if (checked) bits.push('PDF and Markdown reports are ready to download.');
  return bits.join(' ');
}

/** Group summary ending on a reduced run: "all pass WCAG AA only". */
export const groupAllPass = (ids) => `all pass ${namesForPass(ids)}`;

/** The choice of checks on step 2. */
export const CHECKS_LEGEND = 'Checks to run';
export const CHOOSE_CHECKS_LABEL = 'Choose checks';
export const checksSummary = (n) => (n === 0
  ? 'No checks are on. Turn on at least one check to analyse images.'
  : n >= CHECK_OPTIONS.length ? `All ${CHECK_OPTIONS.length} checks on` : `${n} of ${CHECK_OPTIONS.length} checks on`);
export const CHECKS_BLOCKED = 'No checks are on, so nothing was analysed. Turn on at least one check, then press Check images again.';

/** The results screen. Reports keep their own, longer wording. */
export const screenScope = (ids) => `${scopeSentence(ids)} Automated results: check by hand before you cite them.`;

/** The limit of any pass, on the results screen and in both reports. */
export const passScopeNote = () => 'Single characters and very pale text may not be found at all, especially at 16 px and under, '
  + 'so a pass covers only the text that was found. Check such text by hand.';

/** The line under each verdict card: how many colour pairs share the worst result. */
export const summaryCount = (status, count, total) => {
  const [one, many] = {
    FAIL: ['fails', 'fail'], WARN: ['needs review', 'need review'], HARSH: ['is harsh', 'are harsh'], PASS: ['passes', 'pass']
  }[status];
  return `${count} of ${total} colour ${total === 1 ? 'pair' : 'pairs'} ${count === 1 ? one : many}`;
};
export const INCOMPLETE = 'Incomplete';
/** Text that was found but could not be checked: heading, note and each item. */
export const uncheckedHeading = (n) => `${n} text ${n === 1 ? 'item' : 'items'} could not be checked`;
export const UNCHECKED_NOTE =
  'These may be text, but they could not be read well enough to judge. Check their contrast by hand.';
/** One unchecked area: its number, what was read there if anything, and where it is. */
export const uncheckedItem = ({ text, place, across, down }, i) =>
  `Area ${i + 1}: ${text ? `may read "${text}"` : 'no text could be read'}, near the ${place}`
  + (across === undefined ? '' : `, ${across}% from the left and ${down}% from the top`);
export const uncheckedColours = ({ fgHex, bgHex }) =>
  (fgHex ? `${fgHex} and ${bgHex} (estimate)` : 'Colours could not be measured');
export const uncheckedAlt = ({ place }) => `The area near the ${place} that could not be checked`;
export const noTextNote = (n) => `${images(n)} ${n === 1 ? 'has' : 'have'} no text to check.`;

export const SIZE_LABEL = 'Text size';
export const SIZE_OPTIONS = [
  { value: 'small', label: 'Under 24 px' },
  { value: 'large', label: '24 px or more' }
];
export const RESULTS_SIZE_NOTE =
  'Text sizes are estimates. Choose 24 px or more only if all the text in a row is that big (bold text: 18.66 px).';
/** Under a row's words once its size is set by hand. */
export const screenSizeStatus = (p, relies) => (relies
  ? 'Manual override. A pass here relies on it.'
  : `Manual override (detected: ${SIZE_OPTIONS[p.detectedLarge ? 1 : 0].label.toLowerCase()})`);

/** Spoken after a control's name; the colours keep two rows with the same words apart. */
export const forFile = (name, p, twin = false) => ` for ${name}` + (twin ? `, text ${p.fgHex} on ${p.bgHex}` : '');
export const detailsName = (words, p, twin) => `Details${forFile(words, p, twin)}`;
export const aboutName = (label) => `About ${label}`;
export const swatchText = (hex) => `${hex} text`;
export const swatchBackground = (hex) => `${hex} background`;
export const screenLinkText = (tool) => `Check in ${tool} (new tab)`;
export const screenLinkName = (tool, p) => `${screenLinkText(tool)}, text ${p.fgHex} on ${p.bgHex}`;
export const CB_VIEWS_LABEL = 'Colour-blindness views';
