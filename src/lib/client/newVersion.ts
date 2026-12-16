"use client";

/**
 * A page left open while a new version goes live still asks for the old
 * version's code files, which the server no longer has. The browser reports
 * this as a failed "chunk" or module load. A fresh page load fixes it, so
 * the app reloads once by itself. The guard stops a reload loop if the
 * failure has another cause (for example no network).
 */
const KEY = "fm.newVersionReload";

export function isChunkLoadError(e: unknown): boolean {
  if (!e) return false;
  const err = e as { name?: string; message?: string };
  const text = `${err.name ?? ""} ${err.message ?? String(e)}`;
  return /ChunkLoadError|Loading chunk|Failed to load chunk|Loading CSS chunk|dynamically imported module|Importing a module script failed|error loading dynamically imported/i.test(text);
}

/** Reloads the page once per minute at most. Returns false when a reload was already tried. */
export function reloadForNewVersion(): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* storage blocked: still reload once */
  }
  window.location.reload();
  return true;
}
