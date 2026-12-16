import "server-only";
import { env } from "@/lib/server/context";

/**
 * Private photo storage. Uses the R2 bucket (PHOTOS) when it is bound; otherwise falls back to
 * Workers KV (PHOTOS_KV), which needs no payment method on the Cloudflare free plan
 * (1 GB storage, 1,000 writes/day). Images are capped at 12 MB, well under KV's 25 MiB value limit.
 */
export interface PhotoStore {
  put(key: string, body: ReadableStream, contentType: string, meta: Record<string, string>): Promise<void>;
  get(key: string): Promise<ReadableStream | null>;
  delete(key: string): Promise<void>;
}

export function photos(): PhotoStore {
  const e = env();
  if (e.PHOTOS) {
    const r2 = e.PHOTOS;
    return {
      async put(key, body, contentType, meta) {
        await r2.put(key, body, { httpMetadata: { contentType }, customMetadata: meta });
      },
      async get(key) {
        return (await r2.get(key))?.body ?? null;
      },
      async delete(key) {
        await r2.delete(key);
      },
    };
  }
  const kv = e.PHOTOS_KV;
  if (!kv) throw new Error("No photo storage binding (PHOTOS or PHOTOS_KV) configured");
  return {
    async put(key, body, contentType, meta) {
      await kv.put(key, body, { metadata: { contentType, ...meta } });
    },
    async get(key) {
      return kv.get(key, "stream");
    },
    async delete(key) {
      await kv.delete(key);
    },
  };
}
