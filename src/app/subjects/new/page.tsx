"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client/api";
import { PageHero } from "@/components/ui";
import { ArrowLeft, ArrowRight, ClipboardList, ShieldCheck, UserRound } from "lucide-react";
import { CONSENT_LANGUAGES, PATIENT_CONSENT_NOTICE } from "@/lib/legal";
import { needsGuardian } from "@/lib/consent";

const STEPS = [
  { title: "About", hint: "Age, sex, skin tone, background", icon: UserRound },
  { title: "History", hint: "Surgery, trauma, medical history", icon: ClipboardList },
  { title: "Consent", hint: "Photography, research, retention", icon: ShieldCheck },
];

const REGIONS = ["South India", "North India", "East India", "West India", "Central India", "North-East India", "Other / outside India", "Prefer not to say"];

export default function NewSubject() {
  const router = useRouter();
  const [f, setF] = useState({ age_years: "", sex: "unspecified", ancestry_region: "", family_origin_region: "", skin_tone: "", previous_surgery: "", trauma: "", medical_history: "", consent_photography: false, consent_research: false, consent_publication: false, retention_years: "10", consent_language: "en", guardian_name: "", guardian_relation: "", guardian_consent: false });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const last = step === STEPS.length - 1;
  const set = (k: string, v: unknown) => setF((p) => ({ ...p, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (!last) { setStep(step + 1); return; }
    setBusy(true);
    try {
      const r = await api<{ id: string }>("/api/subjects", { method: "POST", json: { ...f, age_years: f.age_years ? Number(f.age_years) : undefined, retention_years: Number(f.retention_years) } });
      router.push(`/subjects/${r.id}`);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-5">
      <PageHero title="Register subject" subtitle={<>A pseudonymous ID (FM-XXXXXX) is generated automatically. Do <strong>not</strong> enter names, phone numbers, addresses or hospital numbers.</>} />
      <ol className="stepper" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((st, i) => {
          const Icon = st.icon;
          const state = i < step ? "done" : i === step ? "current" : "todo";
          return (
            <li key={st.title} className={`stepper-step is-${state}`}>
              {i > 0 && <span className="stepper-line" aria-hidden />}
              <button type="button" className="stepper-hit" onClick={() => setStep(i)} aria-current={i === step ? "step" : undefined}>
                <span className="stepper-dot">{state === "done" ? "✓" : <Icon className="size-4" aria-hidden />}</span>
                <span className="stepper-text"><span className="stepper-title">{i + 1}. {st.title}</span><span className="stepper-hint">{st.hint}</span></span>
              </button>
            </li>
          );
        })}
      </ol>
      {step === 0 && <section className="card grid gap-4 sm:grid-cols-3">
        <label className="block"><span className="label">Age (years)</span><input className="input" type="number" min={0} max={120} value={f.age_years} onChange={(e) => set("age_years", e.target.value)} /></label>
        <label className="block"><span className="label">Sex</span><select className="input" value={f.sex} onChange={(e) => set("sex", e.target.value)}><option value="unspecified">Unspecified</option><option value="F">Female</option><option value="M">Male</option><option value="other">Other</option></select></label>
        <label className="block"><span className="label">Skin tone (Fitzpatrick)</span><select className="input" value={f.skin_tone} onChange={(e) => set("skin_tone", e.target.value)}><option value="">—</option>{["I", "II", "III", "IV", "V", "VI"].map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className="block"><span className="label">Geographic / ancestral background (voluntary)</span><select className="input" value={f.ancestry_region} onChange={(e) => set("ancestry_region", e.target.value)}><option value="">—</option>{REGIONS.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className="block sm:col-span-2"><span className="label">Region of family origin (voluntary)</span><input className="input" value={f.family_origin_region} onChange={(e) => set("family_origin_region", e.target.value)} placeholder="e.g. Dakshina Kannada" /></label>
      </section>}
      {step === 1 && <section className="card grid gap-4">
        <label className="block"><span className="label">Previous surgery</span><textarea className="input" rows={2} value={f.previous_surgery} onChange={(e) => set("previous_surgery", e.target.value)} /></label>
        <label className="block"><span className="label">Trauma</span><textarea className="input" rows={2} value={f.trauma} onChange={(e) => set("trauma", e.target.value)} /></label>
        <label className="block"><span className="label">Relevant medical history</span><textarea className="input" rows={2} value={f.medical_history} onChange={(e) => set("medical_history", e.target.value)} /></label>
        <p className="text-xs text-muted">You can add the full structured case history on the subject page after registering.</p>
      </section>}
      {step === 2 && <section className="card space-y-2 text-sm">
        <h2 className="h2">Consent & retention</h2>
        <p className="whitespace-pre-wrap rounded-2xl bg-[#f6f3fc] p-3 text-xs">{PATIENT_CONSENT_NOTICE}</p>
        <label className="block"><span className="label">Language of consent</span>
          <select className="input" value={f.consent_language} onChange={(e) => set("consent_language", e.target.value)}>{CONSENT_LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
        {needsGuardian(f.age_years ? Number(f.age_years) : null) && (
          <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-3">
            <p className="text-xs font-semibold">This subject is under 18. Parent or guardian consent is required.</p>
            <input className="input" placeholder="Guardian name" value={f.guardian_name} onChange={(e) => set("guardian_name", e.target.value)} />
            <input className="input" placeholder="Relationship" value={f.guardian_relation} onChange={(e) => set("guardian_relation", e.target.value)} />
            <label className="consent-row"><input type="checkbox" checked={f.guardian_consent} onChange={(e) => set("guardian_consent", e.target.checked)} /> Guardian consent obtained</label>
          </div>
        )}
        <label className="consent-row"><input type="checkbox" checked={f.consent_photography} onChange={(e) => set("consent_photography", e.target.checked)} /> Written consent for clinical photography obtained (required)</label>
        <label className="consent-row"><input type="checkbox" checked={f.consent_research} onChange={(e) => set("consent_research", e.target.checked)} /> Consent for use of de-identified data in research</label>
        <label className="consent-row"><input type="checkbox" checked={f.consent_publication} onChange={(e) => set("consent_publication", e.target.checked)} /> Consent for publication of images</label>
        <div className="max-w-xs"><label className="label mt-2">Retention period (years)</label><input className="input" type="number" min={1} max={30} value={f.retention_years} onChange={(e) => set("retention_years", e.target.value)} /></div>
        <p className="pt-1 text-xs text-muted">Summary: {f.age_years || "age not given"}{f.age_years ? " y" : ""} · {f.sex === "unspecified" ? "sex unspecified" : f.sex} · skin tone {f.skin_tone || "—"} · {f.ancestry_region || "background not given"}</p>
      </section>}
      {err && <p className="text-sm text-red-700">{err}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {step > 0 && <button type="button" className="btn-secondary" onClick={() => setStep(step - 1)}><ArrowLeft className="size-4" aria-hidden />Back</button>}
        {last
          ? <button className="btn-primary" disabled={busy || !f.consent_photography || (needsGuardian(f.age_years ? Number(f.age_years) : null) && !f.guardian_consent)}>{busy ? "Saving…" : "Register subject"}</button>
          : <button className="btn-primary">Next: {STEPS[step + 1].title}<ArrowRight className="size-4" aria-hidden /></button>}
        {last && !f.consent_photography && <span className="text-xs text-muted">Record photography consent to register.</span>}
      </div>
    </form>
  );
}
