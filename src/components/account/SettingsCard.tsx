"use client";

import { useEffect, useState } from "react";
import { Download, FlaskConical } from "lucide-react";
import { api } from "@/lib/client/api";
import { forgetSettings, type ClientSettings } from "@/lib/client/settings";
import { aiLabel } from "@/lib/settings";
import { LOCALE_PRESETS } from "@/lib/locale";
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
      const next = await api<ClientSettings>("/api/settings", { method: "PUT", json: { mode: s.mode, ai_enabled: s.ai_enabled, ethics_ref: s.ethics_ref, institution: s.institution, clinic_name: s.clinic_name, lead_clinician: s.lead_clinician, clinic_logo: s.clinic_logo, clinic_contact: s.clinic_contact, report_footer: s.report_footer, locale: s.locale, idle_minutes: s.idle_minutes, photo_storage: s.photo_storage, study_target_n: s.study_target_n } });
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
          <div><label className="label" htmlFor="set-clinic">Clinic name (white-label)</label>
            <input id="set-clinic" className="input" value={s.clinic_name} onChange={(e) => setS({ ...s, clinic_name: e.target.value })} /></div>
          <div><label className="label" htmlFor="set-lead">Lead clinician</label>
            <input id="set-lead" className="input" value={s.lead_clinician} onChange={(e) => setS({ ...s, lead_clinician: e.target.value })} /></div>
          <div><label className="label" htmlFor="set-contact">Clinic contact details</label>
            <input id="set-contact" className="input" value={s.clinic_contact} onChange={(e) => setS({ ...s, clinic_contact: e.target.value })} /></div>
          <div><label className="label" htmlFor="set-foot">Report footer</label>
            <input id="set-foot" className="input" value={s.report_footer} onChange={(e) => setS({ ...s, report_footer: e.target.value })} /></div>
          <div><label className="label" htmlFor="set-logo">Clinic logo</label>
            <input id="set-logo" className="input" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => {
              const f = e.target.files?.[0]; if (!f) return;
              const reader = new FileReader();
              reader.onload = () => setS({ ...s, clinic_logo: String(reader.result ?? "") });
              reader.readAsDataURL(f);
            }} />
            {s.clinic_logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.clinic_logo} alt="Clinic logo preview" className="mt-2 h-12 object-contain" />
            )}
          </div>
          <div><label className="label" htmlFor="set-locale">Date and locale</label>
            <select id="set-locale" className="input" value={s.locale} onChange={(e) => setS({ ...s, locale: e.target.value })}>
              {LOCALE_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select></div>
          <fieldset>
            <legend className="label">Idle log-off</legend>
            <div className="seg">
              {[15, 30].map((n) => <button key={n} type="button" aria-pressed={s.idle_minutes === n} onClick={() => setS({ ...s, idle_minutes: n })}>{n} minutes</button>)}
            </div>
          </fieldset>
          <label className="check-row">
            <input type="checkbox" checked={s.photo_storage === "local"} onChange={(e) => setS({ ...s, photo_storage: e.target.checked ? "local" : "cloud" })} />
            <span className="text-sm text-ink">Local-only photo mode: keep identifiable face photos in this browser, not in clinic cloud storage</span>
          </label>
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
