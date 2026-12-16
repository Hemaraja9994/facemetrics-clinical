"use client";

import { useEffect } from "react";
import { isChunkLoadError, reloadForNewVersion } from "@/lib/client/newVersion";

export default function SwRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    // Recover by itself when a page opened before an update asks for code that has since been replaced.
    const onError = (e: ErrorEvent) => { if (isChunkLoadError(e.error ?? e.message)) reloadForNewVersion(); };
    const onRejection = (e: PromiseRejectionEvent) => { if (isChunkLoadError(e.reason)) reloadForNewVersion(); };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => { window.removeEventListener("error", onError); window.removeEventListener("unhandledrejection", onRejection); };
  }, []);
  return null;
}
