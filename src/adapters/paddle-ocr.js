/**
 * OCR adapter — PaddleOCR PP-OCRv4 via @gutenye/ocr-browser + ONNX Runtime Web.
 *
 * Implements the OcrAdapter interface:
 *   { detect(imageUrl: string): Promise<OcrWord[]> }
 *
 * To swap OCR engines (e.g. Tesseract, cloud API), create a new file in
 * src/adapters/ that exports getOcr() and runOcrOnUrl() with the same
 * signatures — nothing else in the project needs to change.
 *
 * @module adapters/paddle-ocr
 */

import '@gutenye/ocr-browser'; // registers the browser backend the two models use
// The package does not export its two models, so they are imported by path. It
// must be this build folder: the same copy the line above registered.
import { Detection, Recognition } from '../../node_modules/@gutenye/ocr-common/build/models/index.js';
import * as ort from 'onnxruntime-web';
import { detectLines } from './detect-lines.js';

const MODEL_PATHS = {
  detectionPath:   import.meta.env.BASE_URL + 'models/ch_PP-OCRv4_det_infer.onnx',
  recognitionPath: import.meta.env.BASE_URL + 'models/ch_PP-OCRv4_rec_infer.onnx',
  dictionaryPath:  import.meta.env.BASE_URL + 'models/ppocr_keys_v1.txt'
};

// ORT needs an absolute URL — a relative path resolves to the bundle dir.
// __ORT_DIR__ is the versioned runtime folder (ort-<version>), injected at
// build time, so an old service worker's cache of an earlier runtime is never
// used. Keep in sync with preloader.js and scripts/sw.template.js.
ort.env.wasm.wasmPaths = new URL(`${__ORT_DIR__}/`, document.baseURI).href;

let ocrPromise = null;

/**
 * Return (and memoize) the PaddleOCR instance.
 * The first call triggers model loading; subsequent calls return the
 * cached promise so models are only fetched once per session.
 *
 * @returns {Promise<{detect: (url: string) => Promise<object[]>}>}
 */
export function getOcr() {
  if (ocrPromise) return ocrPromise;
  ocrPromise = createOcr();
  return ocrPromise;
}

async function createOcr() {
  const options = {
    models: MODEL_PATHS,
    onnxOptions: {
      executionProviders: hasWebGpu() ? ['webgpu', 'wasm'] : ['wasm']
    }
  };
  // One after the other, as the library's own Ocr.create() does.
  const detection   = await Detection.create(options);
  const recognition = await Recognition.create(options);
  return {
    detect: async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return detectLines(detection, recognition, url, { width: image.naturalWidth, height: image.naturalHeight });
    }
  };
}

/**
 * Run OCR on an image URL and return normalised detections, one per text box the
 * model found. Boxes are never joined (see detect-lines.js).
 *
 * @param {string} url  A blob: or http: URL the browser can load
 * @returns {Promise<import('../core/schema.js').OcrWord[]>}
 */
export async function runOcrOnUrl(url) {
  const ocr   = await getOcr();
  const lines = await ocr.detect(url);
  return lines
    .map((line) => ({
      text:  line.text || '',
      score: typeof line.mean === 'number' ? line.mean : 1,
      bbox:  polyToBbox(line.box)
    }))
    .filter((d) => d.bbox && d.bbox.w > 0 && d.bbox.h > 0);
}

// ── Internal helpers ─────────────────────────────────────────────────────────

/**
 * Whether to use ONNX Runtime Web's WebGPU backend.
 *
 * iOS/iPadOS expose navigator.gpu, but ORT's WebGPU backend does not work on
 * those devices — selecting it makes OCR fail to load. Apple mobile devices
 * therefore fall back to the multi-threaded WASM backend.
 * Keep this check in sync with preloader.js.
 */
function hasWebGpu() {
  return typeof navigator !== 'undefined' && !!navigator.gpu && !isAppleMobile();
}

function isAppleMobile() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  // iPadOS 13+ reports a desktop UA; detect it via touch support.
  return /iP(hone|ad|od)/.test(ua) ||
    (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/** Convert a 4-point polygon [[x,y]…] to an axis-aligned BBox. */
function polyToBbox(poly) {
  if (!poly || !poly.length) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [px, py] of poly) {
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}
