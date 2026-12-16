"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import type { AppSettings } from "@/lib/settings";

export type ClientSettings = AppSettings & { ai_available: boolean };
let cached: Promise<ClientSettings> | null = null;

/** App settings (research/clinic mode, AI on/off), fetched once per page load. */
export function useAppSettings(): ClientSettings | null {
  const [s, setS] = useState<ClientSettings | null>(null);
  useEffect(() => {
    let alive = true;
    if (!cached) cached = api<ClientSettings>("/api/settings").catch((e) => { cached = null; throw e; });
    cached.then((x) => { if (alive) setS(x); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return s;
}

export function forgetSettings() { cached = null; }
