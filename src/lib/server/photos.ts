import { env } from "@/lib/server/context";

/**
 * Photo storage. Uses Cloudflare R2 (binding PHOTOS) when it is configured,
 * otherwise Workers KV (binding PHOTOS_KV), which needs no payment method.
 * Both are private: photos are only served through /api/images/[id]/file after an access check.
 */
export async function putPhoto(key: string, file: File, meta: Record<string, string>): Promise<void> {
  const e = env();
  if (e.PHOTOS) {
    await e.PHOTOS.put(key, file.stream(), { httpMetadata: { contentType: file.type }, customMetadata: meta });
    return;
  }
  if (!e.PHOTOS_KV) throw new Error("No photo storage binding configured (PHOTOS or PHOTOS_KV)");
  await e.PHOTOS_KV.put(key, await file.arrayBuffer(), { metadata: { contentType: file.type, ...meta } });
}

export async function getPhoto(key: string): Promise<ReadableStream | null> {
  const e = env();
  if (e.PHOTOS) return (await e.PHOTOS.get(key))?.body ?? null;
  if (!e.PHOTOS_KV) return null;
  return e.PHOTOS_KV.get(key, "stream");
}

export async function deletePhoto(key: string): Promise<void> {
  const e = env();
  if (e.PHOTOS) return e.PHOTOS.delete(key);
  if (e.PHOTOS_KV) return e.PHOTOS_KV.delete(key);
}
