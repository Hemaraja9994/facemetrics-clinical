"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { MODULES } from "@/lib/modules/registry";
import type { ReferenceRow } from "@/lib/reference/india";

const ALL_MEASURES = MODULES.flatMap((m) => m.measurements.map((x) => ({ id: x.id, name: `${m.name}: ${x.name}` })));

/** Clinician entry of population reference values (e.g. extracted from full-text Indian studies). */
export default function ReferenceEditor() {
  const [rows, setRows] = useState<ReferenceRow[]>([]);
  const [err, setErr] = useState("");
  const [f, setF] = useState({ measurement_id: "nasofrontal_angle", population: "", sex: "all", mean: "", sd: "", unit: "deg", method: "2D photogrammetry", n: "", citation: "", doi: "" });
  const load = () => api<ReferenceRow[]>("/api/references").then(setRows).catch((e) => setErr(e.message));
  useEffect(() => { api<ReferenceRow[]>("/api/references").then(setRows).catch((e) => setErr(e.message)); }, []);
  async function add(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    try {
      await api("/api/references", { method: "POST", json: { ...f, mean: Number(f.mean), sd: f.sd ? Number(f.sd) : undefined, n: f.n ? Number(f.n) : undefined } });
      setF({ ...f, mean: "", sd: "", n: "" }); load();
    } catch (e) { setErr((e as Error).message); }
  }
  async function retire(id: string) {
    const reason = prompt("Reason for retiring this reference row?");
    if (!reason) return;
    await api(`/api/references/${id}`, { method: "DELETE", json: { reason } }); load();
  }
  return (
    <section id="editor" className="card space-y-3">
      <h2 className="h2">Clinician-entered reference values</h2>
      <p className="text-xs text-muted">Enter values only from a cited source, measured with a comparable method (photogrammetric vs. direct). Units must match the app: degrees, ratio, % or mm (mm values are compared only with calibrated photographs).</p>
      <form onSubmit={add} className="grid gap-2 text-xs sm:grid-cols-6">
        <select aria-label="Measurement" className="input sm:col-span-2" value={f.measurement_id} onChange={(e) => setF({ ...f, measurement_id: e.target.value })}>{ALL_MEASURES.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
        <input aria-label="Population" className="input sm:col-span-2" placeholder="Population (e.g. South India, adults 18–30)" value={f.population} onChange={(e) => setF({ ...f, population: e.target.value })} />
        <select aria-label="Sex" className="input" value={f.sex} onChange={(e) => setF({ ...f, sex: e.target.value })}><option value="all">All</option><option value="M">Male</option><option value="F">Female</option></select>
        <select aria-label="Unit" className="input" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })}><option value="deg">deg</option><option value="ratio">ratio</option><option value="%">%</option><option value="mm">mm</option></select>
        <input aria-label="Mean" className="input" placeholder="Mean" value={f.mean} onChange={(e) => setF({ ...f, mean: e.target.value })} />
        <input aria-label="Standard deviation" className="input" placeholder="SD" value={f.sd} onChange={(e) => setF({ ...f, sd: e.target.value })} />
        <input aria-label="Sample size (n)" className="input" placeholder="n" value={f.n} onChange={(e) => setF({ ...f, n: e.target.value })} />
        <input aria-label="Method" className="input sm:col-span-3" placeholder="Method" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })} />
        <input aria-label="Citation" className="input sm:col-span-4" placeholder="Citation (authors, journal, year)" value={f.citation} onChange={(e) => setF({ ...f, citation: e.target.value })} />
        <input aria-label="DOI" className="input sm:col-span-2" placeholder="DOI" value={f.doi} onChange={(e) => setF({ ...f, doi: e.target.value })} />
        <button className="btn-primary sm:col-span-6">Add reference value</button>
      </form>
      {err && <p className="text-xs text-red-700">{err}</p>}
      <div className="overflow-x-auto"><table className="data-table data-table-compact"><thead><tr><th>Measurement</th><th>Population</th><th>Sex</th><th>Mean ± SD</th><th>n</th><th>Source</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}><td>{r.measurement_id}</td><td>{r.population}</td><td>{r.sex}</td><td><span className="value-pill">{r.mean}{r.sd ? ` ± ${r.sd}` : ""} {r.unit}</span></td><td>{r.n ?? ""}</td>
            <td>{r.doi ? <a className="link" href={`https://doi.org/${r.doi}`} target="_blank" rel="noreferrer">{r.citation}</a> : r.citation}</td>
            <td><button className="link" onClick={() => retire(r.id)}>retire</button></td></tr>))}
        </tbody></table></div>
    </section>
  );
}
