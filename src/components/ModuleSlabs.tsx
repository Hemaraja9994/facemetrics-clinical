"use client";

import Icon3D, { MODULE_ICON } from "@/components/Icon3D";
import { MODULES } from "@/lib/modules/registry";
import { PROTOCOL_VERSION } from "@/lib/measure/engine";
import type { ModuleId } from "@/lib/types";

/**
 * Module chooser: each surgery module is a tilted glass slab. Pointer movement
 * eases the slab toward flat (max 6°); keyboard focus flattens it and shows the
 * teal edge. With reduced motion the slab stays at a fixed 4° (see globals.css).
 */
export default function ModuleSlabs({ value, onChange }: { value: ModuleId | null; onChange: (m: ModuleId) => void }) {
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  function track(e: React.PointerEvent<HTMLButtonElement>) {
    if (reduced || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    e.currentTarget.style.setProperty("--rx", `${(-py * 6).toFixed(2)}deg`);
    e.currentTarget.style.setProperty("--ry", `${(px * 6).toFixed(2)}deg`);
  }
  function reset(e: React.PointerEvent<HTMLButtonElement>) {
    e.currentTarget.style.removeProperty("--rx");
    e.currentTarget.style.removeProperty("--ry");
  }
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5" role="radiogroup" aria-label="Surgery module">
      {MODULES.map((m) => {
        const sel = value === m.id;
        return (
          <button key={m.id} type="button" role="radio" aria-checked={sel} onClick={() => onChange(m.id)} onPointerMove={track} onPointerLeave={reset}
            className={`slab ${sel ? "glass-strong glass-selected" : "glass"} flex min-h-[176px] flex-col items-start gap-3 p-4 text-left`}>
            <Icon3D name={MODULE_ICON[m.id] ?? "face"} />
            <span className="text-base font-semibold leading-tight text-[var(--paper)]">{m.name}</span>
            <span className="mt-auto text-xs text-[var(--text-muted)]">{m.views.length} required views · <span className="num">{PROTOCOL_VERSION}</span></span>
          </button>
        );
      })}
    </div>
  );
}
