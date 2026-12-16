/* FaceMetrics Clinical service worker.
 * Caches the app shell, the MediaPipe runtime and model for offline start-up.
 * NEVER caches /api/* (patient data and photographs stay server-side only). */
const VERSION = "fm-sw-1";
const PRECACHE = ["/", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png",
  "/models/face_landmarker.task", "/mediapipe/wasm/vision_wasm_internal.js", "/mediapipe/wasm/vision_wasm_internal.wasm"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  const isStatic = url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/models/") || url.pathname.startsWith("/mediapipe/") || url.pathname.startsWith("/icons/");
  if (isStatic) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
      return res;
    })));
  } else if (e.request.mode === "navigate") {
    // network-first for pages, fall back to cached shell when offline
    e.respondWith(fetch(e.request).catch(() => caches.match("/")));
  }
});
