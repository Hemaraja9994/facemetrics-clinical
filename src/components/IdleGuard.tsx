"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { useAppSettings } from "@/lib/client/settings";

/** Signs out unattended sessions after the clinic idle timeout, with a warning countdown. */
export default function IdleGuard() {
  const settings = useAppSettings();
  const minutes = settings?.idle_minutes ?? 15;
  const [warn, setWarn] = useState(false);
  const [left, setLeft] = useState(60);

  useEffect(() => {
    let last = Date.now();
    const bump = () => { last = Date.now(); setWarn(false); };
    const events = ["pointerdown", "keydown", "mousemove", "touchstart", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const t = window.setInterval(() => {
      const idleMs = Date.now() - last;
      const limit = minutes * 60_000;
      if (idleMs >= limit) {
        void api("/api/auth/logout", { method: "POST" }).catch(() => {});
        window.location.assign("/login?idle=1");
        return;
      }
      if (idleMs >= limit - 60_000) {
        setWarn(true);
        setLeft(Math.max(1, Math.ceil((limit - idleMs) / 1000)));
      }
    }, 1000);
    return () => { events.forEach((e) => window.removeEventListener(e, bump)); window.clearInterval(t); };
  }, [minutes]);

  if (!warn) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="alertdialog" aria-labelledby="idle-title">
      <div className="card max-w-md space-y-3">
        <h2 id="idle-title" className="h2">Still there?</h2>
        <p className="text-sm">You have been inactive. For patient privacy this session will sign out in <b>{left}</b> seconds.</p>
        <button type="button" className="btn-primary" onClick={() => setWarn(false)}>Stay signed in</button>
      </div>
    </div>
  );
}
