/**
 * Production entry: keep static assets and error text reachable even if the
 * OpenNext handler throws. The previous deploy still returned Cloudflare 1101
 * with an empty exception, so this wrapper loads OpenNext lazily and returns
 * the real error instead of letting the isolate die silently.
 */
function errorResponse(error) {
  const message = error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ""}` : String(error);
  return new Response(message, {
    status: 500,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}

async function serveAsset(request, env) {
  if (!env.ASSETS || (request.method !== "GET" && request.method !== "HEAD")) return null;
  const response = await env.ASSETS.fetch(request);
  if (response.status === 404) {
    await response.body?.cancel();
    return null;
  }
  return response;
}

export default {
  async fetch(request, env, ctx) {
    try {
      const asset = await serveAsset(request, env);
      if (asset) return asset;
      const worker = await import("../.open-next/worker.js");
      return await worker.default.fetch(request, env, ctx);
    } catch (error) {
      console.error(JSON.stringify({ level: "error", msg: "worker-entry", err: String(error), stack: error instanceof Error ? error.stack : undefined }));
      return errorResponse(error);
    }
  },
};
