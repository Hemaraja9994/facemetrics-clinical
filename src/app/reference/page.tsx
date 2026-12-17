import { LANDMARKS } from "@/lib/landmarks/catalog";
import { MODULES, PHOTO_PREPARATION, PHOTO_STANDARD_CITATION, VIEW_LABELS } from "@/lib/modules/registry";
import { ViewGlyph } from "@/components/graphics";
import { BOOK_REFERENCES, INDIAN_REFERENCES, PENDING_SOURCES, refValueText } from "@/lib/reference/india";
import { VIEW_TARGETS } from "@/lib/quality/gates";
import ReferenceEditor from "@/components/ReferenceEditor";
import PoseGuideExplorer from "@/components/pose/PoseGuideExplorer";
import { PageHero } from "@/components/ui";

export default function ReferencePage() {
  return (
    <div className="space-y-5 text-sm">
      <PageHero title="Reference & protocol" />
      <div className="chip-row">
        <a className="chip" href="#standard">Photographic standard</a>
        <a className="chip" href="#series">Views by procedure</a>
        <a className="chip" href="#guide3d">3D view guide</a>
        <a className="chip" href="#atlas">Landmark atlas</a>
        {MODULES.map((m) => <a key={m.id} className="chip" href={`#mod-${m.id}`}>{m.name}</a>)}
        <a className="chip" href="#india">Indian reference</a>
        <a className="chip" href="#editor">Clinician-entered values</a>
      </div>

      <section id="standard" className="card space-y-2">
        <h2 className="h2">Photographic standard</h2>
        <p>Views and capture conditions follow the intent of the Institute of Medical Illustrators (IMI) guidance for rhinoplasty photography and published standards for photographic documentation in aesthetic surgery: consistent camera distance, focal length (avoid wide-angle selfie distance), camera height at the subject&apos;s eye level, diffuse even lighting, plain background, Frankfort horizontal level, neutral expression, spectacles removed and hair away from forehead and ears. The app enforces these with the live quality gates below; thresholds are pilot settings and will be tuned.</p>
        <div className="overflow-x-auto"><table className="data-table data-table-compact"><thead><tr><th>View</th><th>Head rotation</th><th>Tilt / level</th><th>Face height in frame</th><th>Expression</th><th>Mesh required</th></tr></thead>
          <tbody>{Object.entries(VIEW_TARGETS).map(([v, t]) => (
            <tr key={v}><td>{VIEW_LABELS[v as keyof typeof VIEW_LABELS]}</td><td>{t.yaw ? `${t.yaw[0]}° to ${t.yaw[1]}°` : "operator"}</td><td>{t.pitchTol !== undefined ? `±${t.pitchTol}° / ±${t.rollTol}°` : "operator"}</td>
              <td>{t.faceHeight ? `${t.faceHeight[0] * 100}–${t.faceHeight[1] * 100}%` : "—"}</td><td>{t.expression}</td><td>{t.meshRequired ? "yes" : "no"}</td></tr>))}</tbody></table></div>
      </section>

      <section id="series" className="card space-y-3">
        <h2 className="h2">Views by procedure</h2>
        <p>Each surgical module asks for the standardised series recommended by Henderson, Larrabee and Krieger (2005): the 5-view head series (frontal, both obliques, both laterals) plus the close-ups and expressions that show the anatomy of that operation. Optional views are offered on the session page and are not counted as missing.</p>
        <div className="grid gap-3 lg:grid-cols-2">
          {MODULES.map((m) => (
            <div key={m.id} className="rounded-2xl border border-line p-3">
              <h3 className="font-semibold text-ink">{m.name}</h3>
              <p className="mt-0.5 text-xs text-muted">Close-up {m.framing.ratio}, {m.framing.format.toLowerCase()} framing. {m.framing.crop}</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {m.views.map((v) => <li key={v} className="series-chip"><ViewGlyph view={v} className="size-5 text-brand" />{VIEW_LABELS[v]}</li>)}
                {(m.optionalViews ?? []).map((v) => <li key={v} className="series-chip is-optional"><ViewGlyph view={v} className="size-5" />{VIEW_LABELS[v]} <span className="text-[10px] font-semibold uppercase">optional</span></li>)}
              </ul>
              {m.framing.note && <p className="mt-2 text-xs text-ink">{m.framing.note}</p>}
            </div>
          ))}
        </div>
        <h3 className="text-sm font-semibold text-ink">Before any photograph</h3>
        <ul className="list-disc pl-5">{PHOTO_PREPARATION.map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="text-xs text-muted">The reproduction ratios (1:3, 1:10 and so on) are those given for a 35 mm camera. With a phone or a different sensor, match the framing described instead: what fills the frame matters, not the ratio itself. Source: {PHOTO_STANDARD_CITATION}</p>
      </section>

      <section id="guide3d" className="card space-y-2">
        <h2 className="h2">3D view guide</h2>
        <p>Pick a view to see the head turn from facing the camera to the standard position. The same guide sits on the capture screen, where it also shows the patient&apos;s current head position for frontal and oblique views.</p>
        <PoseGuideExplorer />
        <p className="text-xs text-muted">The 3D head is a computer-made figure built from the MakeHuman base mesh (CC0 public domain). It is not a real person.</p>
      </section>

      <section id="atlas" className="card">
        <h2 className="h2 mb-2">Landmark atlas</h2>
        <p className="mb-2 text-xs text-muted">Patient side convention: R/L are the patient&apos;s right/left. “Mesh” is the MediaPipe vertex index used for automatic placement; blank = clinician-placed.</p>
        <div className="overflow-x-auto"><table className="data-table data-table-compact"><thead><tr><th>Code</th><th>Name</th><th>Side</th><th>Definition</th><th>Mesh</th><th>Source</th></tr></thead>
          <tbody>{LANDMARKS.map((l) => (
            <tr key={l.id}><td className="font-mono">{l.abbreviation}</td><td>{l.name}</td><td>{l.side}</td><td>{l.definition}</td>
              <td className="font-mono">{l.mesh ?? l.meshAvg?.join("+") ?? ""}{l.meshQuality === "approximate" ? " ~" : ""}</td><td>{l.source}</td></tr>))}</tbody></table></div>
      </section>

      {MODULES.map((m) => (
        <section key={m.id} id={`mod-${m.id}`} className="card">
          <h2 className="h2 mb-2">{m.name} <span className="value-pill">{m.status}</span></h2>
          {m.measurements.length > 0 && (
            <div className="overflow-x-auto"><table className="data-table data-table-compact"><thead><tr><th>Measurement</th><th>Views</th><th>Formula</th><th>Kind</th></tr></thead>
              <tbody>{m.measurements.map((x) => (<tr key={x.id}><td>{x.name}</td><td>{x.views.join(", ")}</td><td>{x.formula}</td><td>{x.kind}</td></tr>))}</tbody></table></div>
          )}
          {m.planned.length > 0 && <p className="mt-2 text-xs text-muted">Planned: {m.planned.join("; ")}</p>}
          <ul className="mt-2 list-disc pl-5 text-xs text-muted">{m.cautions.map((c) => <li key={c}>{c}</li>)}</ul>
        </section>
      ))}

      <section id="india" className="card">
        <h2 className="h2 mb-2">Reference data</h2>
        <p className="mb-2 text-xs text-muted">Shown for context only. Values from papers link to the paper; values from the reference books name the book, chapter and page; values from Dr Drishti&apos;s master table name its section and the study it came from; the Kerala and Zojaji values were checked against the original papers. Values taken from PubMed abstracts are marked and wait for full-text checking.</p>
        <div className="overflow-x-auto"><table className="data-table data-table-compact"><thead><tr><th>Measurement</th><th>Population</th><th>Sex</th><th>Value</th><th>Method</th><th>n</th><th>Taken from</th><th>Source</th></tr></thead>
          <tbody>{[...INDIAN_REFERENCES, ...BOOK_REFERENCES].map((r, i) => (
            <tr key={i}><td>{r.measurementId}</td><td>{r.population}</td><td>{r.sex}</td><td><span className="value-pill">{refValueText(r)}</span></td><td>{r.method}</td><td>{r.n}</td><td>{r.book ?? (r.verified === "full_text" ? "paper (full text)" : r.verified === "abstract" ? "paper (abstract)" : r.verified)}</td>
              <td>{r.source.doi ? <a className="link" href={`https://doi.org/${r.source.doi}`} target="_blank" rel="noreferrer">{r.source.doi}</a> : r.source.citation}</td></tr>))}</tbody></table></div>
        <h3 className="mt-3 text-xs font-semibold uppercase text-muted">Further sources (values not entered in the app)</h3>
        <ul className="list-disc pl-5 text-xs">{PENDING_SOURCES.map((p) => <li key={p.doi}>{p.topic} — <a className="underline" href={`https://doi.org/${p.doi}`} target="_blank" rel="noreferrer">{p.doi}</a></li>)}</ul>
      </section>
      <ReferenceEditor />
    </div>
  );
}
