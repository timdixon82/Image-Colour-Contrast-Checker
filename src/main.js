// App entry point — UI wiring and processing orchestration.
// Each concern lives in its own module; this file only coordinates them.

import './styles.css';
import { version }                    from '../package.json';
import { preloadModels }              from './preloader.js';
import { initDropzone }               from './ui/dropzone.js';
import { initCheckOptions }           from './ui/check-options.js';
import { createQueueRow, setRowStage } from './ui/progress.js';
import {
  renderResultsHeader,
  renderSummary,
  renderImageCard,
  renderThresholdsFooter,
  summaryItemFromEntry
} from './ui/report-view.js';
import { showBatchEnd, showSettings, showStart, renderChosen } from './ui/batch-end.js';
import { renderSettings }             from './ui/settings.js';
import { decodeAndResize, bitmapToImageData } from './core/image.js';
// render/canvas.js is used via report-view.js; no direct imports needed here.
import { analyseImage, setPairSize, sizeKey } from './core/analyse.js';
import { guessScreenshotScale }       from './core/screenshot-scale.js';
import {
  densityChanged, densitySetAll, sizeChanged, notImages, queueStatus,
  DENSITY_HELP, DROP_WHILE_BUSY, DROP_ON_RESULTS, fileRemoved
}                                     from './export/strings.js';
import { wcagLine, advancedLine, overallLine, reportScope, dependsOnSize } from './export/checks.js';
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
const actionBar      = document.getElementById('action-bar');
const failuresEl     = document.getElementById('failures');
const appStatusEl    = document.getElementById('app-status');
const downloadPdfBtn = document.getElementById('download-pdf');
const downloadMdBtn  = document.getElementById('download-md');
const resetBtn       = document.getElementById('reset');
const settingsEl     = document.getElementById('settings');
const densityListEl  = document.getElementById('density-list');
const checkBtn       = document.getElementById('check-images');
const backBtn        = document.getElementById('back');
const continueBtn    = document.getElementById('continue');
const fileAlertEl    = document.getElementById('file-alert');

const batchEls = {
  landing, settings: settingsEl, processing, results, actionBar,
  header: headerEl, failures: failuresEl, status: appStatusEl,
  chosen:          document.getElementById('chosen'),
  chosenCount:     document.getElementById('chosen-count'),
  chosenList:      document.getElementById('chosen-list'),
  startHeading:    document.getElementById('start-heading'),
  settingsHeading: document.getElementById('settings-heading')
};

// ── App state ─────────────────────────────────────────────────────────────────
const state = {
  ocrPromise:     null,
  queue:          [],
  entries:        new Map(),
  busy:           false,
  batchTimestamp: null,
  batchChecks:    null
};

// ── Advanced options: which checks to run ────────────────────────────────────
const checksEl     = document.getElementById('advanced-options');
const checkOptions = initCheckOptions(checksEl);
document.getElementById('density-help-settings').textContent = DENSITY_HELP;

// The thresholds are part of "What the checks mean", so they are always there.
renderThresholdsFooter(document.getElementById('thresholds'));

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

// Step 1 to step 2: read each image so its pixel density can be set before any verdict.
async function addFiles(files) {
  if (state.busy) { appStatusEl.textContent = DROP_WHILE_BUSY; return; }
  if (!results.hidden) { showAlert(DROP_ON_RESULTS); return; }
  state.busy = true;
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
  state.busy = false;
  openSettings();
}

async function prepare(entry) {
  const { bitmap, scale, width, height } = await decodeAndResize(entry.file);
  const header                = new Uint8Array(await entry.file.slice(0, 256 * 1024).arrayBuffer());
  entry.resizeScale           = scale;
  entry.guessedScale          = guessScreenshotScale(header, width, height);
  entry.screenshotScale       = entry.guessedScale;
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

function drawSettings() {
  renderSettings(densityListEl, allEntries(), 'density-help-settings',
    (scale) => { appStatusEl.textContent = densitySetAll(scale); }, removeFile);
}

function openSettings() {
  drawSettings();
  showSettings(batchEls);
}

// Takes a file out before checking; focus moves to the next Remove button.
function removeFile(entry) {
  if (state.busy) return;
  const at = state.queue.indexOf(entry.id);
  state.queue.splice(at, 1);
  state.entries.delete(entry.id);
  const left = state.queue.length;
  if (!left) {
    showStart(batchEls);
    chooseBtn.focus();
  } else {
    const onSettings = !settingsEl.hidden;
    if (onSettings) {
      processing.hidden = true;
      drawSettings();
    } else {
      renderChosen(batchEls, allEntries(), removeFile);
    }
    const list = onSettings ? densityListEl : batchEls.chosenList;
    list.querySelectorAll('.remove-file')[Math.min(at, left - 1)].focus();
  }
  appStatusEl.textContent = fileRemoved(entry.filename, left);
}

// Locked while images are checked, so no setting can differ from the verdicts shown.
function setBusy(busy) {
  state.busy          = busy;
  densityListEl.inert = busy;
  checksEl.inert      = busy;
  checkBtn.setAttribute('aria-disabled', String(busy));
  backBtn.setAttribute('aria-disabled', String(busy));
}

// Step 2 to step 3.
async function checkImages() {
  if (state.busy) return;
  const checks = checkOptions.get();
  if (!checks.length) { checkOptions.blocked(); return; }
  setBusy(true);
  // One selection for the whole batch, so every export says the same thing.
  state.batchChecks    = checks;
  state.batchTimestamp = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  processing.hidden    = false;
  queueEl.replaceChildren();

  const jobs = allEntries().map((entry) => {
    const row = createQueueRow(entry.filename);
    queueEl.append(row);
    return { entry, row };
  });
  for (const { entry, row } of jobs) {
    const stage = (name, extra) => {
      appStatusEl.textContent = queueStatus(entry.filename, setRowStage(row, name, extra));
    };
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
  showBatchEnd(batchEls, allEntries());
}

async function processOne(entry, stage) {
  const { width, height } = entry.sourceCanvas;
  const imageData = entry.sourceCanvas.getContext('2d').getImageData(0, 0, width, height);
  const blob    = await canvasToBlob(entry.sourceCanvas);
  const blobUrl = URL.createObjectURL(blob);

  try {
    stage('ocr');
    const { runOcrOnUrl } = await loadOcrModule();
    entry.detections = await runOcrOnUrl(blobUrl);

    stage('analysing');
    entry.report = analyseImage(imageData, entry.detections, entry.resizeScale * entry.screenshotScale, state.batchChecks);

    stage('done');

    entry.sizeChoices = new Map();
    renderImageCard(cardsEl, entry, changeScreenshotScale, changePairSize);
    refreshSummary();
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

// Re-judges one image from its stored pixels and OCR words; OCR does not rerun.
function changeScreenshotScale(entry, screenshotScale) {
  const { width, height } = entry.sourceCanvas;
  const imageData = entry.sourceCanvas.getContext('2d').getImageData(0, 0, width, height);
  entry.screenshotScale = screenshotScale;
  entry.report = analyseImage(imageData, entry.detections, entry.resizeScale * screenshotScale, state.batchChecks);
  // Keep sizes the user set by hand for pairs that are still there.
  for (const p of entry.report.colourPairs ?? []) {
    const choice = entry.sizeChoices.get(sizeKey(p));
    if (choice) setPairSize(entry.report, p, choice, entry.resizeScale * screenshotScale);
  }
  refreshSummary();
  document.getElementById('app-status').textContent =
    densityChanged(entry.filename, screenshotScale, updateSummary(entry.report));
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
  document.getElementById('app-status').textContent =
    sizeChanged(pair, updateSummary(entry.report), depends);
}

// Both result lines, so a change is never announced with the Advanced checks left out.
function updateSummary(report) {
  return [wcagLine(report), advancedLine(report)].filter(Boolean).join('. ') || overallLine(report);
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
  const items = [];
  for (const id of state.queue) {
    const e = state.entries.get(id);
    if (!e || !e.report) continue;
    items.push(summaryItemFromEntry(e, e.sourceCanvas));
  }
  renderSummary(summaryEl, items);
  // The scope statement names exactly the checks that were run, for one or many images.
  const scope = reportScope(state.queue.map((id) => state.entries.get(id)).filter((e) => e?.report));
  renderResultsHeader(headerEl, state.batchTimestamp, scope);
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
  const appStatus = document.getElementById('app-status');
  downloadPdfBtn.setAttribute('aria-disabled', 'true');
  downloadPdfBtn.style.pointerEvents = 'none';
  if (appStatus) appStatus.textContent = 'Generating PDF report…';
  try {
    await downloadPdf(entries, state.batchTimestamp, `contrast-audit-${stamp()}.pdf`, failedForExport());
    if (appStatus) appStatus.textContent = 'PDF report ready — downloading.';
  } catch (e) {
    if (appStatus) appStatus.textContent = '';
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
  cardsEl.innerHTML    = '';
  summaryEl.innerHTML  = '';
  headerEl.innerHTML   = '';
  queueEl.innerHTML    = '';
  fileAlertEl.textContent = '';
  showStart(batchEls);
});

checkBtn.addEventListener('click', checkImages);
continueBtn.addEventListener('click', openSettings);
backBtn.addEventListener('click', () => {
  if (!state.busy) showStart(batchEls, allEntries(), removeFile);
});

function stamp() {
  return new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
}

// Inside a sideways-scrolling table, keyboard focus can sit half out of view at
// narrow widths: bring the whole control into view (WCAG 2.4.11 and 2.4.12).
results.addEventListener('focusin', ({ target }) => {
  if (target.matches(':focus-visible') && target.closest('.table-scroll')) {
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
});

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
