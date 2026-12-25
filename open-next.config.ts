import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Most pages are prerendered at build time. Serve those cache entries from
// Workers Static Assets so the Free Plan Worker does not re-render HTML on
// every request (dummy cache always misses, which re-runs the Next server).
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
