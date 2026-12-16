"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";

export interface Me { email: string; displayName: string | null; role: "admin" | "surgeon" | "staff"; mustChangePassword?: boolean }

let cached: Promise<Me> | null = null;

/** The signed-in user, fetched once per page load and shared by every component that asks. */
export function useMe(): Me | null {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    let alive = true;
    if (!cached) cached = api<Me>("/api/me").catch((e) => { cached = null; throw e; });
    cached.then((m) => { if (alive) setMe(m); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return me;
}

export const canDecide = (me: Me | null) => !!me && (me.role === "admin" || me.role === "surgeon");
