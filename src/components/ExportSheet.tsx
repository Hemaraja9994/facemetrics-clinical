"use client";

import { useEffect } from "react";
import Icon3D from "@/components/Icon3D";

export interface ExportItem { label: string; hint: string; run?: () => void | Promise<void>; href?: string }

/** Glass sheet that rises from the bottom with export actions. */
export default function ExportSheet({ items, onClose }: { items: ExportItem[]; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Export" className="glass-strong sheet-in w-full max-w-2xl p-5 pb-[max(20px,env(safe-area-inset-bottom))]" style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }} onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-[var(--stroke)]" />
        <div className="mb-4 flex items-center gap-3"><Icon3D name="clipboard" size={44} /><h2 className="h2 text-lg">Export</h2></div>
        <ul className="grid gap-2 sm:grid-cols-2">
          {items.map((it) => {
            const body = <><span className="font-semibold text-[var(--paper)]">{it.label}</span><span className="text-xs text-[var(--text-muted)]">{it.hint}</span></>;
            const cls = "glass flex min-h-[64px] w-full flex-col items-start justify-center gap-0.5 px-4 py-3 text-left hover:glass-selected";
            return <li key={it.label}>{it.href ? <a className={cls} href={it.href} target={it.href.includes("/print") ? "_blank" : undefined} rel="noreferrer">{body}</a> : <button className={cls} onClick={() => it.run?.()}>{body}</button>}</li>;
          })}
        </ul>
        <p className="mt-4 text-xs text-[var(--text-faint)]">Every export records model version, protocol version and calibration status.</p>
        <button className="btn-secondary mt-3 w-full" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
