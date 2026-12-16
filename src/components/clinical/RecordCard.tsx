"use client";

import { useState, type ReactNode } from "react";
import { Check, Save } from "lucide-react";
import { formatDateTime } from "@/lib/dates";

/** A card with a title, the "last saved by" line and a save button that shows progress and errors. */
export default function RecordCard({ id, title, icon, saved, onSave, canSave = true, readOnlyNote, children, actions, saveLabel = "Save" }: {
  id?: string; title: string; icon?: ReactNode;
  saved?: { by: string; at: string; versions?: number } | null;
  onSave?: () => Promise<void>; canSave?: boolean; readOnlyNote?: string;
  children: ReactNode; actions?: ReactNode; saveLabel?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState(false);
  async function save() {
    if (!onSave) return;
    setBusy(true); setErr(""); setOk(false);
    try { await onSave(); setOk(true); setTimeout(() => setOk(false), 2500); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <section id={id} className="card space-y-3" aria-labelledby={id ? `${id}-title` : undefined}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {icon && <span className="record-icon" aria-hidden>{icon}</span>}
          <div>
            <h2 id={id ? `${id}-title` : undefined} className="h2">{title}</h2>
            {saved && <p className="text-[11px] text-muted">Saved by {saved.by}, {formatDateTime(saved.at)}{saved.versions && saved.versions > 1 ? ` · version ${saved.versions}` : ""}</p>}
          </div>
        </div>
        {actions}
      </div>
      {children}
      {onSave && (
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
          {canSave
            ? <button type="button" className="btn-primary" disabled={busy} onClick={save}>{ok ? <Check className="size-4" aria-hidden /> : <Save className="size-4" aria-hidden />}{busy ? "Saving…" : ok ? "Saved" : saveLabel}</button>
            : <p className="text-xs text-muted">{readOnlyNote ?? "Read only for your role."}</p>}
          {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
        </div>
      )}
    </section>
  );
}
