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
  + 'Large text is judged from the height of the letters, after dividing by the screenshot scale of each image; when in doubt it counts as normal text. '
  + 'Detected via PaddleOCR PP-OCRv4.';

export const DISCLAIMER_TEXT =
  'This report is generated automatically to help speed up accessibility review. '
  + 'Results are indicative only — manual verification is required before '
  + 'citing for formal WCAG compliance.';

/** The screenshot scale control on each image, and the line reports print. */
export const SCREENSHOT_SCALE_OPTIONS = [
  { value: 1, label: '1x: standard screen' },
  { value: 2, label: '2x: high resolution screen, such as a Mac' },
  { value: 3, label: '3x: most recent phones' }
];
export const screenshotScaleLabel = (filename) => `Screenshot scale for ${filename}`;
export const SCREENSHOT_SCALE_GUESS_SUFFIX = ' (best guess)';
export const SCREENSHOT_SCALE_HELP =
  'High resolution screens save 2 or 3 image pixels for each point on screen, which makes text look bigger than it is. '
  + 'If you are not sure, pick the higher number, which tests more strictly. '
  + 'The results for this image update when you change it.';
export const screenshotScaleLine = (scale) =>
  `Screenshot scale used: ${scale}x. Text size is judged as image pixels divided by ${scale}.`;
export const screenshotScaleChanged = (filename, scale, summary) =>
  `Screenshot scale for ${filename} is now ${scale}x. Results updated. ${summary}`;

/** The per-pair text size control, the note beside it, and the lines reports print. */
export const SIZE_CHOICES = [
  { value: 'large',    label: 'Large text' },
  { value: 'small',    label: 'Small text' }
];
export const sizeControlLabel = (bgHex, fgHex) => `Text size for background ${bgHex}, foreground ${fgHex}`;
export const SIZE_NOTE =
  'The size comes from OCR (text recognition) on the image and may be wrong. '
  + 'The detector leans strict, so text it calls small may really be large. '
  + 'If you know the real font size, set it here: 24 px or bigger counts as large text '
  + '(18.66 px or bigger if bold). '
  + 'Your choice applies to every text item in this colour pair, which may hold several.';
const sizeWord = (large) => (large ? 'large' : 'small');
const effectiveLarge = (p) => (p.sizeChoice === 'large' || p.sizeChoice === 'small') ? p.sizeChoice === 'large' : p.detectedLarge;
/** The status shown beside the size control and printed in every report. */
export const sizeStatus = (p) => (p.sizeChoice === 'large' || p.sizeChoice === 'small')
  ? `Manual override (detected: ${sizeWord(p.detectedLarge)})`
  : 'Detected from the image';
/** The line every report prints for one colour pair. */
export const sizeLine = (p) => `Text size: ${sizeWord(effectiveLarge(p))}. ${sizeStatus(p)}`;
/** Label for a result that passes only because of the size set by hand; level is 'AA' or 'AAA'. */
export const sizeFlippedNote = (level) =>
  ` This ${level} pass depends on the text size you set; it fails at the detected size.`;
export const sizeChanged = (p, summary) =>
  `Text size for background ${p.bgHex}, foreground ${p.fgHex} is now ${sizeWord(effectiveLarge(p))} text. ${sizeStatus(p)}. Results updated. ${summary}`;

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

/**
 * Short brand label used as the visible text in the web report link and the
 * Markdown link. The arrow glyph that follows it is rendered separately with
 * aria-hidden.
 */
export const VESTIBULAR_CHECKER_BRAND_LABEL = 'VADChecker';

/**
 * Full descriptive label used as the web aria-label, the PDF link text,
 * and the Markdown link text.
 * If the visible text "VADChecker" is ever removed from the web link
 * and the aria-label is removed too, restore a sr-only "(opens in new window)"
 * span to preserve the new-window announcement for screen reader users.
 */
export const VESTIBULAR_CHECKER_FULL_LABEL =
  'Check and adjust this colour pair with VADChecker (opens in new window)';
