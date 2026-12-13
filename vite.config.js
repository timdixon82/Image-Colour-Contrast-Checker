import { readFileSync } from 'fs';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import { runtimeInfo } from './scripts/runtime-version.mjs';
import { swProblem } from './scripts/sw-check.mjs';

// Versioned OCR runtime folder, e.g. ort-1.30.0 (see scripts/runtime-version.mjs).
const { ortDir } = runtimeInfo(fileURLToPath(new URL('.', import.meta.url)));

let cfg; // resolved Vite config, captured for the require-generated-sw plugin

export default defineConfig({
  base: './',
  // PDFKit (pdfkit.es.js) references __dirname in several places (AFM font
  // loaders, ICC profile loader). These code paths are never reached in the
  // browser — we use Roboto TTF Buffers, not AFM strings, and do not use
  // subset — but they exist in the bundle and Rolldown sees them. Defining
  // __dirname as '' prevents a ReferenceError if pdfkit ever evaluates them
  // in a browser context. The empty string is safe: normalizeFilename() in
  // virtual-fs.js strips it as a no-op, and the AFM/ICC paths are dead code.
  define: {
    __dirname: JSON.stringify(''),
    __filename: JSON.stringify(''),
    __ORT_DIR__: JSON.stringify(ortDir),
  },
  plugins: [
    // Polyfill Node.js built-ins required by PDFKit for browser use.
    // We only include the five modules PDFKit actually needs.
    // Restrict to JS/TS files so the inject plugin does not warn on CSS imports.
    nodePolyfills({
      include: ['buffer', 'stream', 'zlib', 'util', 'process'],
      overrides: { fs: false },
    }),
    {
      // public/sw.js is generated (scripts/copy-models.mjs). Without it the page
      // is not cross-origin isolated and OCR fails with only a console error, so
      // fail the production build, and warn on dev start, instead of shipping that.
      name: 'require-generated-sw',
      configResolved(config) {
        cfg = config;
      },
      buildStart() {
        if (cfg.command === 'build') return;
        const problem = swProblem(cfg.publicDir);
        if (problem) this.warn(`[sw] ${problem}`);
      },
      closeBundle() {
        if (cfg.command !== 'build') return;
        const problem = swProblem(resolve(cfg.root, cfg.build.outDir));
        if (problem) throw new Error(`[sw] ${problem}`);
      },
    },
    {
      // js-clipper/clipper.js contains a Latin-1 byte (0xb9, superscript-1 in a
      // comment) that Rolldown (Vite 6+) rejects as non-UTF-8. Rollup 5 was
      // permissive; Rolldown is strict. Re-reading the file as latin1 maps each
      // byte to the matching Unicode code point, producing valid UTF-8 output.
      name: 'fix-non-utf8-deps',
      enforce: 'pre',
      load(id) {
        if (id.includes('js-clipper')) {
          // Strip Vite's cache-busting query string (e.g. ?v=abc123) before
          // calling readFileSync — the query is not part of the filesystem path.
          const content = readFileSync(id.split('?')[0], 'latin1');
          // js-clipper is CommonJS (module.exports = ClipperLib). Shim a CJS
          // environment and re-export as ESM default so that
          // `import clipper from 'js-clipper'` works in browser ES modules.
          return [
            'const module = { exports: {} };',
            content,
            'export default module.exports;',
          ].join('\n');
        }
      }
    }
  ],
  optimizeDeps: {
    // onnxruntime-web: must not be pre-bundled (WASM / worker constraints).
    // js-clipper: contains a Latin-1 byte that Rolldown rejects; handled by the
    //   fix-non-utf8-deps plugin during build but excluded from pre-bundling so
    //   Rolldown never touches it during dep optimisation.
    // The OCR packages: src/adapters/paddle-ocr.js imports two files from
    // ocr-common by path. Pre-bundling would make a second, unregistered copy
    // of the library in dev, and no text would be read.
    exclude: ['onnxruntime-web', 'js-clipper', '@gutenye/ocr-browser', '@gutenye/ocr-common'],
    // blob-stream and opencv-js are CJS modules; include them so Vite transforms
    // them to ESM, making the default import work in the browser.
    include: ['blob-stream', '@gutenye/ocr-common > @techstark/opencv-js'],
  },
  worker: {
    format: 'es'
  },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        main: './index.html',
        privacy: './privacy.html'
      }
    }
  },
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp'
    }
  }
});
