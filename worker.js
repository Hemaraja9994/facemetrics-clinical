/**
 * Production entry point.
 *
 * This file stays separate from the OpenNext bundle so /__worker_health can
 * answer even when the Next.js isolate fails during startup. OpenNext is
 * imported only for application requests.
 */

const STATIC_PREFIXES = ["/_next/static/", "/icons/", "/vendor/", "/models/", "/mediapipe/"];
const STATIC_FILES = new Set(["/favicon.ico", "/sw.js", "/manifest.webmanifest"]);

function isStaticAssetPath(pathname) {
  if (STATIC_FILES.has(pathname)) return true;
  if (STATIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true;
  return /\.[a-zA-Z0-9]+$/.test(pathname) && !pathname.startsWith("/api/");
}

function errorMessage(err) {
  if (err instanceof Error) return `${err.name}: ${err.message}`;
  return String(err);
}

const worker = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/__worker_health") {
      return Response.json({
        ok: true,
        assets: Boolean(env.ASSETS),
      }, { headers: { "Cache-Control": "no-store" } });
    }

    if (env.ASSETS && (request.method === "GET" || request.method === "HEAD") && isStaticAssetPath(url.pathname)) {
      const asset = await env.ASSETS.fetch(request);
      if (asset.status !== 404) return asset;
    }

    try {
      const mod = await import("./opennext-bundle.js");
      return await mod.default.fetch(request, env, ctx);
    } catch (err) {
      const message = errorMessage(err);
      console.error("FaceMetrics worker failed", err);
      return new Response(`FaceMetrics worker failed: ${message}`, {
        status: 500,
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "cache-control": "no-store",
        },
      });
    }
  },
};

export default worker;
