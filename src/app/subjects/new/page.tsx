"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client/api";
import { PageHero } from "@/components/ui";

const REGIONS = ["South India", "North India", "East India", "West India", "Central India", "North-East India", "Other / outside India", "Prefer not to say"];

export default function NewSubject() {
  const router = useRouter();
  const [f, setF] = useState({ age_years: "", sex: "unspecified", ancestry_region: "", family_origin_region: "", skin_tone: "", previous_surgery: "", trauma: "", medical_history: "", consent_photography: false, consent_research: false, consent_publication: false, retention_years: "10" });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string, v: unknown) => setF((p) => ({ ...p, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      const r = await api<{ id: string }>("/api/subjects", { method: "POST", json: { ...f, age_years: f.age_years ? Number(f.age_years) : undefined, retention_years: Number(f.retention_years) } });
      router.push(`/subjects/${r.id}`);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-5">
      <PageHero title="Register subject" subtitle={<>A pseudonymous ID (FM-XXXXXX) is generated automatically. Do <strong>not</strong> enter names, phone numbers, addresses or hospital numbers.</>} />
      <section className="card grid gap-4 sm:grid-cols-3">
        <label className="block"><span className="label">Age (years)</span><input className="input" type="number" min={0} max={120} value={f.age_years} onChange={(e) => set("age_years", e.target.value)} /></label>
        <label className="block"><span className="label">Sex</span><select className="input" value={f.sex} onChange={(e) => set("sex", e.target.value)}><option value="unspecified">Unspecified</option><option value="F">Female</option><option value="M">Male</option><option value="other">Other</option></select></label>
        <label className="block"><span className="label">Skin tone (Fitzpatrick)</span><select className="input" value={f.skin_tone} onChange={(e) => set("skin_tone", e.target.value)}><option value="">—</option>{["I", "II", "III", "IV", "V", "VI"].map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className="block"><span className="label">Geographic / ancestral background (voluntary)</span><select className="input" value={f.ancestry_region} onChange={(e) => set("ancestry_region", e.target.value)}><option value="">—</option>{REGIONS.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className="block sm:col-span-2"><span className="label">Region of family origin (voluntary)</span><input className="input" value={f.family_origin_region} onChange={(e) => set("family_origin_region", e.target.value)} placeholder="e.g. Dakshina Kannada" /></label>
      </section>
      <section className="card grid gap-4">
        <label className="block"><span className="label">Previous surgery</span><textarea className="input" rows={2} value={f.previous_surgery} onChange={(e) => set("previous_surgery", e.target.value)} /></label>
        <label className="block"><span className="label">Trauma</span><textarea className="input" rows={2} value={f.trauma} onChange={(e) => set("trauma", e.target.value)} /></label>
        <label className="block"><span className="label">Relevant medical history</span><textarea className="input" rows={2} value={f.medical_history} onChange={(e) => set("medical_history", e.target.value)} /></label>
      </section>
      <section className="card space-y-2 text-sm">
        <h2 className="h2">Consent & retention</h2>
        <label className="consent-row"><input type="checkbox" checked={f.consent_photography} onChange={(e) => set("consent_photography", e.target.checked)} /> Written consent for clinical photography obtained (required)</label>
        <label className="consent-row"><input type="checkbox" checked={f.consent_research} onChange={(e) => set("consent_research", e.target.checked)} /> Consent for use of de-identified data in research</label>
        <label className="consent-row"><input type="checkbox" checked={f.consent_publication} onChange={(e) => set("consent_publication", e.target.checked)} /> Consent for publication of images</label>
        <div className="max-w-xs"><label className="label mt-2">Retention period (years)</label><input className="input" type="number" min={1} max={30} value={f.retention_years} onChange={(e) => set("retention_years", e.target.value)} /></div>
      </section>
      {err && <p className="text-sm text-red-700">{err}</p>}
      <button className="btn-primary w-full sm:w-auto" disabled={busy || !f.consent_photography}>{busy ? "Saving…" : "Register"}</button>
    </form>
  );
}
