"use client";

import { useEffect, useState } from "react";
import { Download, FlaskConical } from "lucide-react";
import { api } from "@/lib/client/api";
import { forgetSettings, type ClientSettings } from "@/lib/client/settings";
import { aiLabel } from "@/lib/settings";
import { IconTile } from "@/components/ui";

/** Admin-only: research or clinic mode, AI on or off, and what reports print at the top. */
export default function SettingsCard() {
  const [s, setS] = useState<ClientSettings | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { api<ClientSettings>("/api/settings").then(setS).catch((e) => setErr(e.message)); }, []);
  async function save(ev: React.FormEvent) {
    ev.preventDefault(); if (!s) return; setMsg(""); setErr("");
    try {
      const next = await api<ClientSettings>("/api/settings", { method: "PUT", json: { mode: s.mode, ai_enabled: s.ai_enabled, ethics_ref: s.ethics_ref, institution: s.institution } });
      setS({ ...s, ...next }); forgetSettings(); setMsg("Settings saved.");
    } catch (e) { setErr((e as Error).message); }
  }
  return (
    <form id="settings" onSubmit={save} className="card space-y-3">
      <h2 className="h2 flex items-center gap-2"><IconTile icon={FlaskConical} tone="violet" /> App settings (admin)</h2>
      {!s ? <p className="text-sm text-muted">Loading…</p> : (
        <>
          <fieldset>
            <legend className="label">How the app is being used</legend>
            <div className="seg" role="radiogroup" aria-label="How the app is being used">
              {(["research", "clinic"] as const).map((m) => (
                <button key={m} type="button" role="radio" aria-checked={s.mode === m} onClick={() => setS({ ...s, mode: m })}>
                  {m === "research" ? "Research (validation)" : "Clinic"}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-muted">Reports and AI drafts are labelled “{aiLabel(s.mode)}”. AI drafts are logged next to the clinician’s final text in both modes.</p>
          </fieldset>
          <label className="check-row">
            <input type="checkbox" checked={s.ai_enabled} onChange={(e) => setS({ ...s, ai_enabled: e.target.checked })} />
            <span className="text-sm text-ink">Allow dictation and AI drafting</span>
          </label>
          {!s.ai_available && <p className="text-xs text-orange-800">The AI service is not connected on this server, so dictation and drafting stay hidden.</p>}
          <div><label className="label" htmlFor="set-inst">Institution name on reports</label>
            <input id="set-inst" className="input" value={s.institution} onChange={(e) => setS({ ...s, institution: e.target.value })} /></div>
          <div><label className="label" htmlFor="set-eth">Ethics approval and trial registration</label>
            <input id="set-eth" className="input" value={s.ethics_ref} placeholder="For example IEC number and CTRI number" onChange={(e) => setS({ ...s, ethics_ref: e.target.value })} /></div>
        </>
      )}
      {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
      {msg && <p className="text-sm font-medium text-emerald-800">{msg}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={!s}>Save settings</button>
        <a className="btn-secondary" href="/api/ai/export"><Download className="size-4" aria-hidden />AI draft vs final (CSV)</a>
      </div>
    </form>
  );
}
