// Copies the MediaPipe WebAssembly runtime into /public so the app works offline
// and never loads code from a third-party CDN (clinical privacy + CSP).
import { cpSync, mkdirSync, existsSync } from "node:fs";
const src = "node_modules/@mediapipe/tasks-vision/wasm";
const dst = "public/mediapipe/wasm";
if (!existsSync(src)) { console.warn("[copy-mediapipe] tasks-vision not installed yet"); process.exit(0); }
mkdirSync(dst, { recursive: true });
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) cpSync(`${src}/${f}`, `${dst}/${f}`);
console.log("[copy-mediapipe] copied wasm runtime to", dst);
