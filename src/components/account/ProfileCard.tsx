"use client";

import { useEffect, useState } from "react";
import { IdCard } from "lucide-react";
import { api } from "@/lib/client/api";
import { IconTile } from "@/components/ui";
import SignaturePad from "@/components/account/SignaturePad";

interface Profile { full_name: string | null; designation: string | null; qualifications: string | null; registration_no: string | null; institution: string | null; signature_png: string | null }
const FIELDS: { key: keyof Profile; label: string; hint?: string }[] = [
  { key: "full_name", label: "Full name as it should appear on reports" },
  { key: "designation", label: "Designation", hint: "For example Associate Professor, Plastic Surgery" },
  { key: "qualifications", label: "Qualifications", hint: "For example MBBS, MS, MCh" },
  { key: "registration_no", label: "Registration number", hint: "Medical or RCI council registration" },
  { key: "institution", label: "Institution" },
];

/** The clinician's own details, printed with their sign-off. */
export default function ProfileCard() {
  const [p, setP] = useState<Profile | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { api<Profile>("/api/profile").then(setP).catch((e) => setErr(e.message)); }, []);
  async function save(ev: React.FormEvent) {
    ev.preventDefault(); setMsg(""); setErr("");
    try { await api("/api/profile", { method: "PUT", json: p }); setMsg("Profile saved."); } catch (e) { setErr((e as Error).message); }
  }
  return (
    <form id="profile" onSubmit={save} className="card space-y-3">
      <h2 className="h2 flex items-center gap-2"><IconTile icon={IdCard} tone="orange" /> Profile for signing reports</h2>
      {!p ? <p className="text-sm text-muted">Loading…</p> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {FIELDS.map((f) => (
              <div key={f.key} className={f.key === "full_name" ? "sm:col-span-2" : ""}>
                <label className="label" htmlFor={`pf-${f.key}`}>{f.label}</label>
                <input id={`pf-${f.key}`} className="input" value={(p[f.key] as string | null) ?? ""} onChange={(e) => setP({ ...p, [f.key]: e.target.value })} />
                {f.hint && <p className="mt-1 text-xs text-muted">{f.hint}</p>}
              </div>
            ))}
          </div>
          <div><p className="label">Signature image</p><SignaturePad value={p.signature_png} onChange={(v) => setP({ ...p, signature_png: v })} /></div>
        </>
      )}
      {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
      {msg && <p className="text-sm font-medium text-emerald-800">{msg}</p>}
      <button className="btn-primary" disabled={!p}>Save profile</button>
    </form>
  );
}
