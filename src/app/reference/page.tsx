import { LANDMARKS } from "@/lib/landmarks/catalog";
import { MODULES } from "@/lib/modules/registry";
import { INDIAN_REFERENCES, PENDING_SOURCES } from "@/lib/reference/india";
import { VIEW_TARGETS } from "@/lib/quality/gates";
import ReferenceEditor from "@/components/ReferenceEditor";

export default function ReferencePage() {
  return (
    <div className="space-y-5 text-sm">
      <h1 className="h1">Reference & protocol</h1>

      <section className="card space-y-2">
        <h2 className="h2">Photographic standard</h2>
        <p>Views and capture conditions follow the intent of the Institute of Medical Illustrators (IMI) guidance for rhinoplasty photography and published standards for photographic documentation in aesthetic surgery: consistent camera distance, focal length (avoid wide-angle selfie distance), camera height at the subject&apos;s eye level, diffuse even lighting, plain background, Frankfort horizontal level, neutral expression, spectacles removed and hair away from forehead and ears. The app enforces these with the live quality gates below; thresholds are pilot settings and will be tuned.</p>
        <table className="w-full text-xs"><thead className="text-left uppercase text-slate-500"><tr><th>View</th><th>Head rotation</th><th>Tilt / level</th><th>Face height in frame</th><th>Expression</th><th>Mesh required</th></tr></thead>
          <tbody>{Object.entries(VIEW_TARGETS).map(([v, t]) => (
            <tr key={v} className="border-t border-slate-100"><td className="py-1">{v}</td><td>{t.yaw ? `${t.yaw[0]}° to ${t.yaw[1]}°` : "operator"}</td><td>{t.pitchTol !== undefined ? `±${t.pitchTol}° / ±${t.rollTol}°` : "operator"}</td>
              <td>{t.faceHeight ? `${t.faceHeight[0] * 100}–${t.faceHeight[1] * 100}%` : "—"}</td><td>{t.expression}</td><td>{t.meshRequired ? "yes" : "no"}</td></tr>))}</tbody></table>
      </section>

      <section className="card">
        <h2 className="h2 mb-2">Landmark atlas</h2>
        <p className="mb-2 text-xs text-slate-500">Patient side convention: R/L are the patient&apos;s right/left. “Mesh” is the MediaPipe vertex index used for automatic placement; blank = clinician-placed.</p>
        <div className="overflow-x-auto"><table className="w-full text-xs"><thead className="text-left uppercase text-slate-500"><tr><th>Code</th><th>Name</th><th>Side</th><th>Definition</th><th>Mesh</th><th>Source</th></tr></thead>
          <tbody>{LANDMARKS.map((l) => (
            <tr key={l.id} className="border-t border-slate-100 align-top"><td className="py-1 font-mono">{l.abbreviation}</td><td>{l.name}</td><td>{l.side}</td><td>{l.definition}</td>
              <td className="font-mono">{l.mesh ?? l.meshAvg?.join("+") ?? ""}{l.meshQuality === "approximate" ? " ~" : ""}</td><td>{l.source}</td></tr>))}</tbody></table></div>
      </section>

      {MODULES.map((m) => (
        <section key={m.id} className="card">
          <h2 className="h2 mb-2">{m.name} <span className="text-xs font-normal text-slate-500">({m.status})</span></h2>
          {m.measurements.length > 0 && (
            <table className="w-full text-xs"><thead className="text-left uppercase text-slate-500"><tr><th>Measurement</th><th>Views</th><th>Formula</th><th>Kind</th></tr></thead>
              <tbody>{m.measurements.map((x) => (<tr key={x.id} className="border-t border-slate-100"><td className="py-1">{x.name}</td><td>{x.views.join(", ")}</td><td>{x.formula}</td><td>{x.kind}</td></tr>))}</tbody></table>
          )}
          {m.planned.length > 0 && <p className="mt-2 text-xs text-slate-600">Planned: {m.planned.join("; ")}</p>}
          <ul className="mt-2 list-disc pl-5 text-xs text-slate-600">{m.cautions.map((c) => <li key={c}>{c}</li>)}</ul>
        </section>
      ))}

      <section className="card">
        <h2 className="h2 mb-2">Indian population reference data</h2>
        <p className="mb-2 text-xs text-slate-500">Shown for context only. Values taken from PubMed abstracts are marked; full-text verification and SDs are pending clinician review.</p>
        <table className="w-full text-xs"><thead className="text-left uppercase text-slate-500"><tr><th>Measurement</th><th>Population</th><th>Sex</th><th>Mean</th><th>Method</th><th>n</th><th>Verified</th><th>Source</th></tr></thead>
          <tbody>{INDIAN_REFERENCES.map((r, i) => (
            <tr key={i} className="border-t border-slate-100"><td className="py-1">{r.measurementId}</td><td>{r.population}</td><td>{r.sex}</td><td>{r.mean} {r.unit}</td><td>{r.method}</td><td>{r.n}</td><td>{r.verified}</td>
              <td><a className="underline" href={`https://doi.org/${r.source.doi}`} target="_blank" rel="noreferrer">{r.source.doi}</a></td></tr>))}</tbody></table>
        <h3 className="mt-3 text-xs font-semibold uppercase text-slate-600">Sources identified, values pending extraction</h3>
        <ul className="list-disc pl-5 text-xs">{PENDING_SOURCES.map((p) => <li key={p.doi}>{p.topic} — <a className="underline" href={`https://doi.org/${p.doi}`} target="_blank" rel="noreferrer">{p.doi}</a></li>)}</ul>
      </section>
      <ReferenceEditor />
    </div>
  );
}
