"use client";

import type { FieldDef } from "@/lib/clinical";
import DictateButton from "@/components/clinical/DictateButton";

type Value = Record<string, unknown>;

/** Renders a list of clinical fields. Every control is labelled for screen readers. */
export default function FieldForm({ fields, value, onChange, idPrefix, disabled, columns = 2 }: {
  fields: FieldDef[]; value: Value; onChange: (v: Value) => void; idPrefix: string; disabled?: boolean; columns?: 1 | 2;
}) {
  const set = (k: string, v: unknown) => onChange({ ...value, [k]: v });
  return (
    <div className={`grid gap-3 ${columns === 2 ? "md:grid-cols-2" : ""}`}>
      {fields.map((f) => {
        const id = `${idPrefix}-${f.key}`;
        const wide = f.type === "longtext" || f.type === "checks";
        const cls = wide && columns === 2 ? "md:col-span-2" : "";
        const v = value[f.key];
        switch (f.type) {
          case "boolean":
            return (
              <label key={f.key} className={`check-row ${cls}`}>
                <input type="checkbox" disabled={disabled} checked={v === true} onChange={(e) => set(f.key, e.target.checked)} />
                <span>{f.label}</span>
              </label>
            );
          case "checks": {
            const picked = Array.isArray(v) ? (v as string[]) : [];
            return (
              <fieldset key={f.key} className={cls}>
                <legend className="label">{f.label}</legend>
                <div className="check-grid">
                  {f.options!.map((o) => (
                    <label key={o} className="check-pill">
                      <input type="checkbox" disabled={disabled} checked={picked.includes(o)}
                        onChange={(e) => set(f.key, e.target.checked ? [...picked, o] : picked.filter((x) => x !== o))} />
                      <span>{o}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            );
          }
          case "scale": {
            const n = typeof v === "number" ? v : null;
            const steps = Array.from({ length: (f.max ?? 10) - (f.min ?? 0) + 1 }, (_, i) => (f.min ?? 0) + i);
            return (
              <fieldset key={f.key} className={cls}>
                <legend className="label">{f.label}{f.hint ? <span className="ml-1 normal-case tracking-normal text-muted">({f.hint})</span> : null}</legend>
                <div className="scale-row" role="radiogroup" aria-label={f.label}>
                  {steps.map((s) => (
                    <label key={s} className="scale-step" data-level={Math.round((s - (f.min ?? 0)) / ((f.max ?? 10) - (f.min ?? 0)) * 4)}>
                      <input type="radio" name={id} disabled={disabled} checked={n === s} onChange={() => set(f.key, s)} />
                      <span>{s}</span>
                    </label>
                  ))}
                  {n !== null && !disabled && <button type="button" className="ml-1 text-xs font-semibold text-muted underline" onClick={() => set(f.key, undefined)}>clear</button>}
                </div>
              </fieldset>
            );
          }
          case "select":
            return (
              <label key={f.key} className={`block ${cls}`}>
                <span className="label">{f.label}</span>
                <select className="input" disabled={disabled} value={typeof v === "string" ? v : ""} onChange={(e) => set(f.key, e.target.value || undefined)}>
                  <option value="">—</option>
                  {f.options!.map((o) => <option key={o}>{o}</option>)}
                </select>
              </label>
            );
          case "date":
            return (
              <label key={f.key} className={`block ${cls}`}>
                <span className="label">{f.label}</span>
                <input type="date" className="input" disabled={disabled} value={typeof v === "string" ? v : ""} onChange={(e) => set(f.key, e.target.value || undefined)} />
              </label>
            );
          case "longtext":
            return (
              <div key={f.key} className={cls}>
                <div className="flex items-end justify-between gap-2">
                  <label htmlFor={id} className="label">{f.label}</label>
                  {!disabled && <DictateButton label={f.label} onText={(t) => set(f.key, [typeof v === "string" ? v : "", t].filter(Boolean).join(v ? " " : ""))} />}
                </div>
                <textarea id={id} className="input min-h-[84px]" disabled={disabled} value={typeof v === "string" ? v : ""} onChange={(e) => set(f.key, e.target.value)} />
              </div>
            );
          default:
            return (
              <label key={f.key} className={`block ${cls}`}>
                <span className="label">{f.label}</span>
                <input className="input" disabled={disabled} placeholder={f.hint} value={typeof v === "string" ? v : ""} onChange={(e) => set(f.key, e.target.value)} />
              </label>
            );
        }
      })}
    </div>
  );
}
