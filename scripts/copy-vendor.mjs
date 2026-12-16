// Copies the in-browser PDF reader and OCR engine into /public/vendor so medical records are
// read on the clinician's own device: no file or text is sent to a third-party service,
// and nothing is loaded from a CDN (clinical privacy + CSP).
import { cpSync, mkdirSync, existsSync } from "node:fs";

const copies = [
  ["node_modules/pdfjs-dist/build/pdf.worker.min.mjs", "public/vendor/pdfjs/pdf.worker.min.mjs"],
  ["node_modules/tesseract.js/dist/worker.min.js", "public/vendor/tesseract/worker.min.js"],
  ["node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js", "public/vendor/tesseract/core/tesseract-core-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js", "public/vendor/tesseract/core/tesseract-core-simd-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js", "public/vendor/tesseract/core/tesseract-core-relaxedsimd-lstm.wasm.js"],
  ["node_modules/@tesseract.js-data/eng/4.0.0/eng.traineddata.gz", "public/vendor/tesseract/lang/eng.traineddata.gz"],
];
let n = 0;
for (const [src, dst] of copies) {
  if (!existsSync(src)) { console.warn("[copy-vendor] missing", src); continue; }
  mkdirSync(dst.slice(0, dst.lastIndexOf("/")), { recursive: true });
  cpSync(src, dst);
  n++;
}
console.log(`[copy-vendor] copied ${n} files to public/vendor`);
