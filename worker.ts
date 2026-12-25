/**
 * Production entry point.
 *
 * OpenNext's generated worker is loaded only inside fetch so a startup failure
 * can be caught and reported instead of becoming Cloudflare Error 1101.
 * Static files are served from the ASSETS binding first, which keeps icons,
 * scripts, and styles available even if the Next.js isolate throws.
 */

interface WorkerEnv {
  ASSETS?: Fetcher;
}

interface OpenNextWorker {
  fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response>;
}

const STATIC_PREFIXES = ["/_next/static/", "/icons/", "/vendor/", "/models/", "/mediapipe/"];
const STATIC_FILES = new Set(["/favicon.ico", "/sw.js", "/manifest.webmanifest"]);

function isStaticAssetPath(pathname: string): boolean {
  if (STATIC_FILES.has(pathname)) return true;
  if (STATIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true;
  return /\.[a-zA-Z0-9]+$/.test(pathname) && !pathname.startsWith("/api/");
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) return `${err.name}: ${err.message}`;
  return String(err);
}

const worker = {
  async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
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
      // Loaded here so a module-evaluation failure becomes a caught response.
      const mod = await import("./.open-next/worker.js") as { default: OpenNextWorker };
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
