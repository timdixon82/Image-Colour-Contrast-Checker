// App entry point — UI wiring and processing orchestration.
// Each concern lives in its own module; this file only coordinates them.

import './styles.css';
import { version }                    from '../package.json';
import { preloadModels }              from './preloader.js';
import { initDropzone }               from './ui/dropzone.js';
import { initCheckOptions }           from './ui/check-options.js';
import { initGlossary }               from './ui/glossary.js';
import { signature, reachable, stepReason, resultsNotice, drawSteps, createStepHistory } from './ui/steps.js';
import { createQueueRow, setRowStage } from './ui/progress.js';
import {
  renderResultsHeader,
  renderSummary,
  renderImageCard,
  renderThresholdsFooter
} from './ui/report-view.js';
import { batchEnd, showStep, renderChosen } from './ui/batch-end.js';
import { renderSettings }             from './ui/settings.js';
import { decodeAndResize, bitmapToImageData } from './core/image.js';
// render/canvas.js is used via report-view.js; no direct imports needed here.
import { analyseImage, setPairSize, sizeKey } from './core/analyse.js';
import { guessScreenshotScale, statedScale }       from './core/screenshot-scale.js';
import {
  densityChanged, densitySetAll, sizeChanged, notImages, queueStatus,
  DENSITY_HELP, DROP_WHILE_BUSY, DROP_ON_RESULTS, fileRemoved, filesAdded,
  STEPS_BUSY, APP_NAME, stepTitle, RESULTS_SIZE_NOTE,
  uncheckedHeading
}                                     from './export/strings.js';
import { wcagLine, advancedLine, overallLine, reportChecks, dependsOnSize } from './export/checks.js';
import { buildMarkdown, downloadMarkdown } from './export/markdown.js';
import { downloadPdf }                from './export/pdf.js';

// OCR is lazy-loaded on first use to keep the initial page weight low.
let ocrModulePromise = null;
function loadOcrModule() {
  if (!ocrModulePromise) ocrModulePromise = import('./adapters/paddle-ocr.js');
  return ocrModulePromise;
}

// ── DOM refs ─────────────────────────────────────────────────────────────────
const dlBar    = document.getElementById('dl-bar');
const dlPct    = document.getElementById('dl-pct');
const dlStatus = document.getElementById('dl-status');

const dropzoneEl     = document.getElementById('dropzone');
const inputEl        = document.getElementById('file-input');
const chooseBtn      = document.getElementById('choose-files');
const landing        = document.getElementById('landing');
const processing     = document.getElementById('processing');
const queueEl        = document.getElementById('queue');
const results        = document.getElementById('results');
const headerEl       = document.getElementById('results-header');
const summaryEl      = document.getElementById('summary');
const cardsEl        = document.getElementById('cards');
const failuresEl     = document.getElementById('failures');
const appStatusEl    = document.getElementById('app-status');
const downloadPdfBtn = document.getElementById('download-pdf');
const downloadMdBtn  = document.getElementById('download-md');
const resetBtn       = document.getElementById('reset');
const settingsEl     = document.getElementById('settings');
const densityListEl  = document.getElementById('density-list');
const checkBtn       = document.getElementById('check-images');
const continueBtn    = document.getElementById('continue');
const fileAlertEl    = document.getElementById('file-alert');
const stepButtons    = [...document.querySelectorAll('.steps button')];

const batchEls = {
  landing, settings: settingsEl, processing, results, failures: failuresEl,
  chosen:          document.getElementById('chosen'),
  chosenCount:     document.getElementById('chosen-count'),
  chosenList:      document.getElementById('chosen-list'),
  startHeading:    document.getElementById('start-heading'),
  settingsHeading: document.getElementById('settings-heading'),
  resultsHeading:  document.getElementById('results-heading')
};

// ── App state ─────────────────────────────────────────────────────────────────
const state = {
  step:           1,
  ocrPromise:     null,
  queue:          [],
  entries:        new Map(),
  busy:           false,
  batchTimestamp: null,
  batchChecks:    null,
  checked:        '',  // signature of the choices that made the results held
  stale:          false
};

// ── Checks to run, and what they mean ────────────────────────────────────────
const checkOptions = initCheckOptions(document.getElementById('checks'), () => settingsChanged());
document.getElementById('density-help-settings').textContent = DENSITY_HELP;
const setAllEl = document.getElementById('set-all');
const sizeNoteEl = document.getElementById('size-note');
sizeNoteEl.textContent = RESULTS_SIZE_NOTE;

// The thresholds are part of "What the checks mean", so they are always there.
renderThresholdsFooter(document.getElementById('thresholds'));
initGlossary(document.getElementById('help'), document.getElementById('check-glossary'));

// ── OCR warm-up ───────────────────────────────────────────────────────────────
// Loads the OCR module and initialises its model session. Idempotent: the
// first call starts the work and every later call awaits the same promise.
// The promise always resolves — a load failure is logged and surfaces later
// as a per-image error in the processing queue.
function warmOcr() {
  if (!state.ocrPromise) {
    state.ocrPromise = loadOcrModule()
      .then((mod) => mod.getOcr())
      .catch((err) => { console.error('OCR engine failed to load:', err); });
  }
  return state.ocrPromise;
}

// ── File handling ─────────────────────────────────────────────────────────────
// Safari before 15.4 has no crypto.randomUUID; fall back to a simple unique id.
function uuid() {
  return crypto.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// Read each image as it is chosen, so its image scale can be set before any verdict.
async function addFiles(files) {
  if (state.busy) { say(DROP_WHILE_BUSY); return; }
  if (state.step === 3) { showAlert(DROP_ON_RESULTS); return; }
  setReading(true);
  for (const file of files) {
    const entry = { id: uuid(), file, filename: file.name };
    try {
      await prepare(entry);
    } catch (err) {
      console.error(`[${entry.filename}]`, err); // nosemgrep: javascript.lang.security.audit.unsafe-formatstring.unsafe-formatstring
      entry.error = err?.message || String(err);
    }
    state.entries.set(entry.id, entry);
    state.queue.push(entry.id);
  }
  setReading(false);
  drawList();
  // The reader stays where they are until they choose to move (WCAG 3.2.5).
  settingsChanged(filesAdded(state.queue.length, state.step === 1));
}

function setReading(busy) {
  state.busy = busy;
  redrawSteps();
}

async function prepare(entry) {
  const { bitmap, scale, width, height } = await decodeAndResize(entry.file);
  const header                = new Uint8Array(await entry.file.slice(0, 256 * 1024).arrayBuffer());
  entry.resizeScale           = scale;
  entry.guessedScale          = guessScreenshotScale(header, width, height);
  entry.screenshotScale       = entry.guessedScale;
  entry.statedScale           = statedScale(header);
  const { canvas } = bitmapToImageData(bitmap);
  bitmap.close?.();
  entry.sourceCanvas = htmlCanvasFrom(canvas);
}

const allEntries = () => state.queue.map((id) => state.entries.get(id));

// A role="alert" line, so it is seen and announced. Cleared first to repeat it.
function showAlert(message) {
  fileAlertEl.textContent = '';
  fileAlertEl.textContent = message;
  if (message) fileAlertEl.scrollIntoView({ block: 'nearest' });
}

// ── Steps ─────────────────────────────────────────────────────────────────────
const stepHistory = createStepHistory(window.history);

// `quiet` is for screen readers only: the message is announced but not drawn.
const say = (message, quiet = false) => {
  appStatusEl.classList.toggle('sr-only', quiet);
  appStatusEl.textContent = message;
};

/** What the step buttons and the results depend on. */
const view = () => ({
  count:   state.queue.length,
  checked: state.checked,
  now:     signature(allEntries(), checkOptions.get())
});

const redrawSteps = () => drawSteps(stepButtons, state.step, view(), state.busy);

/** The list of files on the step being shown. */
function drawList() {
  if (state.step === 1) renderChosen(batchEls, allEntries(), removeFile);
  if (state.step === 2) {
    processing.hidden = true;
    renderSettings(densityListEl, setAllEl, allEntries(), 'density-help-settings',
      (scale) => settingsChanged(densitySetAll(scale)), removeFile, () => settingsChanged());
  }
}

function show(step) {
  state.step = step;
  stepHistory.moveTo(step);
  drawList();
  say('');
  showAlert('');
  redrawSteps();
  showStep(batchEls, step);
  const heading = [batchEls.startHeading, batchEls.settingsHeading, batchEls.resultsHeading][step - 1];
  document.title = `${stepTitle(step, heading.textContent)}. ${APP_NAME}`;
}

/** A step button or Continue: open the step, or say why it cannot be. */
function go(step) {
  if (state.busy) say(STEPS_BUSY);
  else if (!reachable(step, view())) say(stepReason(step, view()));
  else show(step);
}

// Old results stay hidden until the files and settings match them again.
function settingsChanged(message = '') {
  redrawSteps();
  const notice = resultsNotice(state.stale, view());
  state.stale = notice.stale;
  say([message, notice.message].filter(Boolean).join(' '));
}

window.addEventListener('popstate', ({ state: entry }) => {
  let step = stepHistory.popped(entry);
  if (step === null) return;
  if (state.busy) { stepHistory.moveTo(state.step); say(STEPS_BUSY); return; }
  while (!reachable(step, view())) step -= 1;
  show(step);
});

// Takes a file out; focus moves to the next Remove button.
function removeFile(entry) {
  if (state.busy) return;
  const at = state.queue.indexOf(entry.id);
  state.queue.splice(at, 1);
  state.entries.delete(entry.id);
  const left = state.queue.length;
  if (!left) {
    clearResults();
    if (state.step === 1) drawList();
    else show(1);
    chooseBtn.focus();
  } else {
    drawList();
    const list = state.step === 2 ? densityListEl : batchEls.chosenList;
    list.querySelectorAll('.remove-file')[Math.min(at, left - 1)].focus();
  }
  settingsChanged(fileRemoved(entry.filename, left));
}

// Locked while images are checked, so no setting can differ from the verdicts shown.
function setBusy(busy) {
  state.busy          = busy;
  densityListEl.inert = busy;
  setAllEl.inert      = busy;
  document.getElementById('checks').inert = busy;
  checkBtn.setAttribute('aria-disabled', String(busy));
  redrawSteps();
}

function clearResults() {
  state.checked = '';
  state.stale   = false;
  for (const el of [cardsEl, summaryEl, headerEl, queueEl, failuresEl]) el.replaceChildren();
}

// Step 2 to step 3.
async function checkImages() {
  if (state.busy) return;
  const checks = checkOptions.get();
  if (!checks.length) { checkOptions.blocked(); return; }
  const entries = allEntries();
  // Nothing changed and nothing to retry: the results held are still the answer.
  if (state.checked === signature(entries, checks) && !entries.some((e) => e.error && e.sourceCanvas)) {
    show(3);
    return;
  }
  clearResults();
  setBusy(true);
  // One selection for the whole batch, so every export says the same thing.
  state.batchChecks    = checks;
  state.batchTimestamp = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  processing.hidden    = false;

  const jobs = entries.map((entry) => {
    const row = createQueueRow(entry.filename);
    queueEl.append(row);
    return { entry, row };
  });
  for (const { entry, row } of jobs) {
    const stage = (name, extra) => say(queueStatus(entry.filename, setRowStage(row, name, extra)));
    // An image that could not be read stays failed; any other failure is tried again.
    if (!entry.sourceCanvas) { stage('failed', entry.error); continue; }
    delete entry.error;
    try {
      await processOne(entry, stage);
    } catch (err) {
      console.error(`[${entry.filename}]`, err); // nosemgrep: javascript.lang.security.audit.unsafe-formatstring.unsafe-formatstring
      // Failed means not checked: drop any part result so it is never exported.
      delete entry.report;
      entry.error = err?.message || String(err);
      stage('failed', entry.error);
    }
  }

  setBusy(false);
  // Again now every image has an outcome: a failure after the last pass must show.
  refreshSummary();
  const end = batchEnd(batchEls, entries);
  if (!end) return;
  if (end.show) {
    state.checked = signature(entries, checks);
    show(3);
  }
  // On the results step the summary cards already show this.
  say(end.message, end.show);
}

const pixels = ({ sourceCanvas }) =>
  sourceCanvas.getContext('2d').getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);

// A file never changes under its id, so its text is read once and kept for a recheck.
async function readText(entry) {
  const blobUrl = URL.createObjectURL(await canvasToBlob(entry.sourceCanvas));
  try {
    const { runOcrOnUrl } = await loadOcrModule();
    entry.detections = await runOcrOnUrl(blobUrl);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

async function processOne(entry, stage) {
  if (!entry.detections) {
    stage('ocr');
    await readText(entry);
  }

  stage('analysing');
  entry.sizeChoices ??= new Map();
  analyse(entry);

  stage('done');

  renderImageCard(cardsEl, entry, changeScreenshotScale, changePairSize);
  refreshSummary();
}

// Judges from the stored pixels and words, keeping sizes the user set by hand.
function analyse(entry) {
  const scale = entry.resizeScale * entry.screenshotScale;
  entry.report = analyseImage(pixels(entry), entry.detections, scale, state.batchChecks);
  for (const p of entry.report.colourPairs ?? []) {
    const choice = entry.sizeChoices.get(sizeKey(p));
    if (choice) setPairSize(entry.report, p, choice, scale);
  }
}

// Re-judges one image at once from the results step; OCR does not rerun.
function changeScreenshotScale(entry, screenshotScale) {
  entry.screenshotScale = screenshotScale;
  analyse(entry);
  state.checked = signature(allEntries(), state.batchChecks);
  refreshSummary();
  redrawSteps();
  say(densityChanged(entry.filename, screenshotScale, updateSummary(entry.report)));
}

// Judges one colour pair as large or small text by the user's choice; session only.
function changePairSize(entry, pair, choice) {
  setPairSize(entry.report, pair, choice, entry.resizeScale * entry.screenshotScale);
  // Choosing the detected size again clears the override.
  if (pair.sizeChoice === 'detected') entry.sizeChoices.delete(sizeKey(pair));
  else entry.sizeChoices.set(sizeKey(pair), pair.sizeChoice);
  refreshSummary();
  const on      = entry.report.checks;
  const depends = ['wcag-aa', 'wcag-aaa', 'advanced'].some((group) => dependsOnSize([pair], group, on));
  say(sizeChanged(pair, updateSummary(entry.report), depends));
}

// Both result lines, so a change is never announced with the Advanced checks left out.
function updateSummary(report) {
  const lines = [wcagLine(report), advancedLine(report)].filter(Boolean).join('. ') || overallLine(report);
  const missed = report.unchecked?.length;
  return missed ? `${lines}. ${uncheckedHeading(missed)}` : lines;
}

function htmlCanvasFrom(maybeOffscreen) {
  if (maybeOffscreen instanceof HTMLCanvasElement) return maybeOffscreen;
  const canvas = document.createElement('canvas');
  canvas.width  = maybeOffscreen.width;
  canvas.height = maybeOffscreen.height;
  canvas.getContext('2d', { colorSpace: 'srgb' }).drawImage(maybeOffscreen, 0, 0);
  return canvas;
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => b ? resolve(b) : reject(new Error('canvas.toBlob returned null')), 'image/png');
  });
}

function refreshSummary() {
  const reports = allEntries().filter((e) => e.report).map((e) => e.report);
  renderSummary(summaryEl, reports, failedForExport().length);
  // The scope statement names exactly the checks that were run.
  renderResultsHeader(headerEl, reportChecks(reports[0]));
  sizeNoteEl.hidden = !reports.some((r) => r.hasText && r.colourPairs.length);
}

function entriesForExport() {
  return state.queue
    .map((id) => state.entries.get(id))
    .filter((e) => e && e.report && e.sourceCanvas);
}

/** Images that could not be checked, listed in both reports. */
const failedForExport = () => allEntries().filter((e) => e.error);

// ── Exports ───────────────────────────────────────────────────────────────────
downloadPdfBtn.addEventListener('click', async () => {
  if (downloadPdfBtn.getAttribute('aria-disabled') === 'true') return;
  const entries = entriesForExport();
  if (!entries.length) return;
  downloadPdfBtn.setAttribute('aria-disabled', 'true');
  downloadPdfBtn.style.pointerEvents = 'none';
  say('Generating PDF report…');
  try {
    await downloadPdf(entries, state.batchTimestamp, `contrast-audit-${stamp()}.pdf`, failedForExport());
    say('PDF report ready — downloading.');
  } catch (e) {
    say('');
    alert(`Could not generate PDF: ${e.message}`);
  } finally {
    downloadPdfBtn.removeAttribute('aria-disabled');
    downloadPdfBtn.style.pointerEvents = '';
  }
});

downloadMdBtn.addEventListener('click', () => {
  const entries = entriesForExport();
  if (!entries.length) return;
  downloadMarkdown(buildMarkdown(entries, state.batchTimestamp, failedForExport()), `contrast-audit-${stamp()}.md`);
});

resetBtn.addEventListener('click', () => {
  state.queue = [];
  state.entries.clear();
  state.batchTimestamp = null;
  state.batchChecks    = null;
  clearResults();
  show(1);
});

checkBtn.addEventListener('click', checkImages);
continueBtn.addEventListener('click', () => go(2));
stepButtons.forEach((button, i) => button.addEventListener('click', () => go(i + 1)));
// Moved by script: a hash change would add a history entry between steps.
document.querySelector('.skip-link').addEventListener('click', (e) => {
  e.preventDefault();
  document.getElementById('app').focus();
});

function stamp() {
  return new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
}

// ── Footer ────────────────────────────────────────────────────────────────────
const footerEl  = document.getElementById('app-footer');
const repoBase  = 'https://github.com/timdixon82/Image-Colour-Contrast-Checker';
const sep = () => { const s = document.createElement('span'); s.className = 'sep'; s.setAttribute('aria-hidden', 'true'); s.textContent = '·'; return s; };
// sendReferrer drops `noreferrer` (keeping `noopener`) so the destination
// sees this site as the referrer — used for the timdixon.net links.
const lnk = (href, text, sendReferrer) => Object.assign(document.createElement('a'), { href, target: '_blank', rel: sendReferrer ? 'noopener' : 'noopener noreferrer', textContent: text });
const lnkSelf = (href, text) => Object.assign(document.createElement('a'), { href, textContent: text });
if (footerEl) {
  footerEl.append(
    `v${version}`,
    sep(), lnk(repoBase, 'Open source on GitHub'),
    sep(), lnk(`${repoBase}/blob/main/LICENSE`, 'MIT Licence'),
    sep(), lnk(`${repoBase}#dependencies-and-licensing`, 'Third-party licences'),
    sep(), lnkSelf('./privacy.html', 'Privacy'), /* same-site: no new tab (finding 10) */
    sep(), lnk('https://www.timdixon.net/contact/', 'Contact / feedback', true),
    sep(), lnk('https://timdixon.net', '© Tim Dixon', true)
  );
}

// ── Theme picker ──────────────────────────────────────────────────────────────
// window.tdTheme is set synchronously by the inline bootstrap script in
// index.html before this module runs. It manages persistence and data-theme.
const themeSelect = document.getElementById('theme-select');

themeSelect.addEventListener('change', () => {
  window.tdTheme.set(themeSelect.value);
});

function updateThemePicker() {
  themeSelect.value = window.tdTheme.get();
}

// Sync the select to the current theme on load.
updateThemePicker();

// ── Model download ────────────────────────────────────────────────────────────
// The page is usable and scrollable while the models download — only the
// dropzone is held in a loading state. When the download finishes the dropzone
// switches to its interactive state in place, without moving the viewport, so
// a reader part-way down the page is not pulled back to the top.
function activateDropzone() {
  dropzoneEl.classList.remove('is-loading');
  dropzoneEl.removeAttribute('aria-disabled');
}

preloadModels(({ pct, label, fileIndex, fileCount, done }) => {
  dlBar.style.width = pct + '%';
  dlPct.textContent = Math.round(pct) + '%';
  if (!done) {
    dlStatus.textContent = label
      ? `Downloading ${label} (${fileIndex + 1} of ${fileCount})`
      : 'Starting download…';
  } else {
    // Files are cached — warm the OCR engine, then enable the dropzone. The
    // dropzone stays in its loading state through warm-up so there is a
    // single, in-place transition once everything is ready.
    dlStatus.textContent = 'Preparing the OCR engine…';
    warmOcr().finally(activateDropzone);
  }
});

initDropzone({
  dropzoneEl, inputEl, chooseBtn, onFiles: addFiles,
  onRejected: (names) => showAlert(names.length ? notImages(names) : '')
});
