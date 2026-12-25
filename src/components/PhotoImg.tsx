"use client";

import { useEffect, useState } from "react";
import { resolvePhotoSrc } from "@/lib/client/localPhotos";

/** Photograph that may live in IndexedDB (local-only mode) or in private clinic storage. */
export default function PhotoImg({ id, alt, className }: { id: string; alt: string; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    resolvePhotoSrc(id).then((u) => { if (alive) setSrc(u); }).catch(() => {});
    return () => { alive = false; };
  }, [id]);
  if (!src) return <span className={className} aria-hidden />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={className} />;
}

export function usePhotoSrc(id: string | null): string | null {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    resolvePhotoSrc(id).then((u) => { if (alive) setSrc(u); }).catch(() => {});
    return () => { alive = false; };
  }, [id]);
  return id ? src : null;
}
