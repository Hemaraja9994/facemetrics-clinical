"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import LandmarkCanvas from "@/components/LandmarkCanvas";
import MeasurementTable from "@/components/MeasurementTable";
import { PageHero } from "@/components/ui";
import JourneyBar from "@/components/progress/JourneyBar";
import { useBreadcrumb } from "@/components/AppShell";
import { ViewGlyph } from "@/components/graphics";
import { Download, FileSpreadsheet, History, Newspaper, Rotate3d } from "lucide-react";
import dynamic from "next/dynamic";

const FaceMesh3D = dynamic(() => import("@/components/pose/FaceMesh3D"), { ssr: false });
import PublicationExport from "@/components/clinical/PublicationExport";
import { canDecide, useMe } from "@/lib/client/me";
import { CARD, detectCard } from "@/lib/calibration/card";
import { api, imageUrl } from "@/lib/client/api";
import { landmarksForView, MAPPING_VERSION } from "@/lib/landmarks/catalog";
import { evaluate, landmarksToPointMap, scaleCalibration } from "@/lib/measure/engine";
import { MODULE_BY_ID, VIEW_LABELS } from "@/lib/modules/registry";
import type { CalibrationStatus, Landmark, MeasurementResult, ModuleId, Point, QualityReport, ReferenceRange, ViewId } from "@/lib/types";
import { populations, rowToRange, type ReferenceRow } from "@/lib/reference/india";
import { formatDate, formatDateTime } from "@/lib/dates";
import { describeCamera, type CameraExif } from "@/lib/exif";

interface LS { id: string; parent_id: string | null; source: string; model_version: string | null; landmarks_json: string; reason: string | null; created_by: string; created_at: string }
interface Data {
  image: { id: string; session_id: string; view: ViewId; width: number; height: number; captured_at: string; quality_json: string | null; quality_passed: number; override_reason: string | null; camera_json: string | null; subject_id: string; module: ModuleId; timepoint: string; subject_sex: string };
  landmarkSets: LS[];
  measurementSet: { id: string; landmark_set_id: string; calibration_json: string; results_json: string; created_at: string } | null;
}
interface AuditRow { at: string; actor: string; action: string; detail_json: string | null }

export default function ImagePage() {
  const { id } = useParams<{ id: string }>();
  const [d, setD] = useState<Data | null>(null);
  const [lms, setLms] = useState<Landmark[]>([]);
  const [dirty, setDirty] = useState(false);
  const [placing, setPlacing] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [cal, setCal] = useState<CalibrationStatus>({ kind: "none" });
  const [calPts, setCalPts] = useState<Point[]>([]);
  const [calMm, setCalMm] = useState("10");
  const [calibrating, setCalibrating] = useState(false);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState("");
  const [auditRows, setAuditRows] = useState<AuditRow[] | null>(null);
  const [labels, setLabels] = useState(true);
  const [points, setPoints] = useState(true);
  const [lines, setLines] = useState(false);
  const [activeM, setActiveM] = useState<string | null>(null);
  const [refs, setRefs] = useState<ReferenceRange[]>([]);
  const [population, setPopulation] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [view3d, setView3d] = useState<Landmark[] | null>(null); // landmarks as they stood when the 3D view was opened
  const [cardMsg, setCardMsg] = useState<{ tone: "good" | "warn" | "info"; text: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const autoScan = useRef(false);
  const me = useMe();
  useEffect(() => { api<ReferenceRow[]>("/api/references").then((r) => setRefs(r.map(rowToRange))).catch(() => {}); }, []);

  function apply(data: Data) {
    setD(data);
    const cur = data.landmarkSets[0];
    setLms(cur ? (JSON.parse(cur.landmarks_json) as Landmark[]) : []);
    setCal(data.measurementSet ? (JSON.parse(data.measurementSet.calibration_json) as CalibrationStatus) : { kind: "none" });
    setDirty(false);
  }
  const load = () => api<Data>(`/api/images/${id}`).then(apply);
  useEffect(() => {
    let alive = true;
    api<Data>(`/api/images/${id}`).then((data) => {
      if (!alive) return;
      apply(data);
      // A photo with no saved scale is checked once for the printed calibration card.
      const saved = data.measurementSet ? (JSON.parse(data.measurementSet.calibration_json) as CalibrationStatus) : null;
      if (!autoScan.current && (!saved || saved.kind === "none")) { autoScan.current = true; void findCard(true, data.image); }
    }).catch((e) => alive && setMsg(e.message));
    return () => { alive = false; };
  }, [id]);

  const view = d?.image.view;
  const mod = d ? MODULE_BY_ID[d.image.module] : null;
  const preview: MeasurementResult[] = useMemo(() => (mod && view ? evaluate(mod.measurements, { view, pts: landmarksToPointMap(lms) }, cal) : []), [mod, view, lms, cal]);
  useBreadcrumb(d && view ? [
    { label: "Subjects", href: "/subjects" },
    { label: d.image.subject_id, href: `/subjects/${d.image.subject_id}` },
    { label: `Session ${d.image.timepoint}`, href: `/sessions/${d.image.session_id}` },
    { label: VIEW_LABELS[view] },
  ] : null);
  if (!d || !mod || !view) return <p className={msg ? "text-red-700" : "text-muted"}>{msg || "Loading…"}</p>;

  const quality: QualityReport | null = d.image.quality_json ? JSON.parse(d.image.quality_json) : null;
  const defs = landmarksForView(view);
  const missing = defs.filter((def) => !lms.find((l) => l.id === def.id));
  const lowConf = lms.filter((l) => l.confidence < 0.6 && l.source === "auto");
  const sex = d.image.subject_sex === "M" || d.image.subject_sex === "F" ? d.image.subject_sex : undefined;

  function move(lid: string, p: Point) {
    setLms((prev) => prev.map((l) => (l.id === lid ? { ...l, x: p.x, y: p.y, confidence: 1, visibility: "visible", source: l.source === "clinician" ? "clinician" : "auto_corrected" } : l)));
    setDirty(true);
  }
  function place(p: Point) {
    if (calibrating) {
      const next = [...calPts, p].slice(-2);
      setCalPts(next);
      return;
    }
    if (!placing) return;
    const def = defs.find((x) => x.id === placing)!;
    setLms((prev) => [...prev.filter((l) => l.id !== def.id), {
      id: def.id, name: def.name, abbreviation: def.abbreviation, side: def.side, view: view!, x: p.x, y: p.y, confidence: 1, visibility: "visible",
      source: "clinician", modelVersion: "manual", mappingVersion: MAPPING_VERSION,
    }]);
    setDirty(true);
    const nextMissing = missing.filter((m) => m.id !== def.id)[0];
    setPlacing(nextMissing ? nextMissing.id : null);
  }
  function applyCalibration() {
    try {
      if (calPts.length !== 2) throw new Error("Click two points on the ruler first");
      setCal(scaleCalibration(calPts[0], calPts[1], Number(calMm), "scale reference in facial plane"));
      setCalibrating(false); setMsg("Calibration applied – press Save to store it.");
    } catch (e) { setMsg((e as Error).message); }
  }

  /** Looks for the printed calibration card in the photo and, if found, sets the scale from its 50 mm edge. */
  async function findCard(auto: boolean, dims?: { width: number; height: number }) {
    setScanning(true);
    try {
      const img = new Image();
      img.src = imageUrl(id);
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0);
      const found = detectCard(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      if (!found) {
        if (!auto) setCardMsg({ tone: "info", text: "No calibration card found in this photo. Use the manual scale below, or retake the photo with the card held beside the face." });
        return;
      }
      const dim = dims ?? d?.image ?? { width: c.width, height: c.height };
      const sx = dim.width / c.width, sy = dim.height / c.height;
      const pt = (p: Point) => ({ x: p.x * sx, y: p.y * sy });
      const p1 = pt(found.corner), p2 = pt(found.xMarker);
      setCal({ ...scaleCalibration(p1, p2, CARD.edgeXMm, `Calibration card ${CARD.version}, found automatically`), method: "card", tiltPct: Math.round(found.tiltPct * 10) / 10, markers: [p1, p2, pt(found.yMarker)] } as CalibrationStatus);
      setCardMsg(found.tilted
        ? { tone: "warn", text: `Calibration card found, but its two edges disagree by ${found.tiltPct.toFixed(1)}%, so it was tilted away from the camera. Millimetre values may be off by that much. Retake if you can.` }
        : { tone: "good", text: `Calibration card found and the scale is set (edges agree within ${found.tiltPct.toFixed(1)}%). Press Save to store it.` });
    } catch { if (!auto) setCardMsg({ tone: "info", text: "The photo could not be scanned for the card." }); }
    finally { setScanning(false); }
  }

  async function save() {
    setMsg("");
    try {
      let lsId = d!.landmarkSets[0]?.id;
      if (dirty || !lsId) {
        if (!reason.trim()) { setMsg("Enter a reason for the correction (stored in the audit trail)."); return; }
        const r = await api<{ id: string }>(`/api/images/${id}/landmarks`, { method: "POST", json: { landmarks: lms, source: "clinician", parent_id: lsId ?? null, reason } });
        lsId = r.id;
      }
      await api(`/api/images/${id}/measurements`, { method: "POST", json: { landmark_set_id: lsId, calibration: cal } });
      setReason(""); setMsg("Saved."); await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  function exportCsv() {
    const rows = [["measurement_id", "name", "view", "side", "value", "unit", "normalised_value", "normalised_by", "calibration", "confidence", "flags", "formula", "protocol_version"]];
    for (const r of preview) rows.push([r.id, r.name, r.view, r.side, r.value?.toString() ?? "", r.unit, r.normalised?.value.toString() ?? "", r.normalised?.by ?? "", r.calibration, r.confidence.toString(), r.flags.join("|"), r.formula, r.protocolVersion]);
    download(new Blob([rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" }), `facemetrics-${id}.csv`);
  }
  async function exportAnnotated() {
    const img = new Image();
    img.src = imageUrl(id);
    await img.decode();
    const c = document.createElement("canvas");
    c.width = d!.image.width; c.height = d!.image.height;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const r = Math.max(4, c.width / 220);
    ctx.font = `${r * 2.6}px sans-serif`;
    for (const l of lms) {
      ctx.fillStyle = l.source !== "auto" ? "#2563eb" : l.confidence < 0.6 ? "#dc2626" : "#16a34a";
      ctx.beginPath(); ctx.arc(l.x, l.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = r / 3; ctx.strokeStyle = "black"; ctx.strokeText(l.abbreviation, l.x + r * 1.6, l.y - r);
      ctx.fillStyle = "white"; ctx.fillText(l.abbreviation, l.x + r * 1.6, l.y - r);
    }
    ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(0, c.height - r * 5, c.width, r * 5);
    ctx.fillStyle = "white";
    ctx.fillText(`${d!.image.subject_id} · ${VIEW_LABELS[view!]} · ${d!.image.timepoint} · ${cal.kind === "none" ? "uncalibrated" : "calibrated"} · FaceMetrics Clinical`, r * 2, c.height - r * 1.8);
    c.toBlob((b) => b && download(b, `facemetrics-${id}-annotated.png`), "image/png");
  }
  async function showAudit() { setAuditRows(await api<AuditRow[]>(`/api/audit?type=image&id=${id}`)); }

  const photo = readPhotoSource(d.image.camera_json);
  const cardMarks = cal.kind === "scale_reference" && cal.method === "card" && cal.markers?.length === 3 ? (() => {
    const [o, x, y] = cal.markers!; const r = Math.max(6, d.image.width / 120), sw = Math.max(2, d.image.width / 500);
    return <g><polyline points={`${x.x},${x.y} ${o.x},${o.y} ${y.x},${y.y}`} fill="none" stroke="#10b981" strokeWidth={sw} strokeDasharray={`${sw * 3} ${sw * 2}`} />
      {[o, x, y].map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={r} fill="none" stroke="#10b981" strokeWidth={sw} />)}</g>;
  })() : null;
  const calExtra = calPts.length ? (
    <g>{calPts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={Math.max(4, d.image.width / 220)} fill="#a855f7" stroke="white" />)}
      {calPts.length === 2 && <line x1={calPts[0].x} y1={calPts[0].y} x2={calPts[1].x} y2={calPts[1].y} stroke="#a855f7" strokeWidth={Math.max(2, d.image.width / 600)} />}</g>
  ) : cardMarks;

  return (
    <div className="space-y-4">
      <PageHero
        icon={<ViewGlyph view={view} className="size-8" />}
        title={<>{VIEW_LABELS[view]} · {mod.name}</>}
        subtitle={<>Subject <Link className="font-semibold underline" href={`/subjects/${d.image.subject_id}`}>{d.image.subject_id}</Link> · session <Link className="font-semibold underline" href={`/sessions/${d.image.session_id}`}>{d.image.session_id}</Link> · {d.image.timepoint} · {photo.source === "import" ? <>taken {formatDate(d.image.captured_at)} · imported, retrospective</> : <>captured {formatDateTime(d.image.captured_at)}</>}</>}
        actions={<>
          <button className="btn-on-dark" onClick={exportCsv}><FileSpreadsheet className="size-4" aria-hidden /> CSV</button>
          <button className="btn-on-dark" onClick={exportAnnotated}><Download className="size-4" aria-hidden /> Annotated image</button>
          {canDecide(me) && <button className="btn-on-dark" onClick={() => { setPublishing(true); setTimeout(() => document.getElementById("publication")?.scrollIntoView({ behavior: "smooth" }), 50); }}><Newspaper className="size-4" aria-hidden /> For publication</button>}
          <button className="btn-on-dark" onClick={() => { setView3d(lms); setTimeout(() => document.getElementById("view3d")?.scrollIntoView({ behavior: "smooth" }), 50); }}><Rotate3d className="size-4" aria-hidden /> 3D view</button>
          <button className="btn-ghost-dark" onClick={showAudit}><History className="size-4" aria-hidden /> Audit</button>
        </>}
      />
      <JourneyBar subjectId={d.image.subject_id} sessionId={d.image.session_id} current="landmarks" refreshKey={`${d.landmarkSets.length}:${d.measurementSet?.id ?? ""}`} />
      {view3d && <FaceMesh3D src={imageUrl(id)} width={d.image.width} height={d.image.height} landmarks={view3d} onClose={() => setView3d(null)} />}
      {publishing && <PublicationExport imageId={id} subjectId={d.image.subject_id} width={d.image.width} height={d.image.height} landmarks={lms} onClose={() => setPublishing(false)} />}
      <div className="lg:hidden"><div className="chip-row">
        <a className="chip" href="#review">Review</a>
        <a className="chip" href="#calibration">Calibration</a>
        <a className="chip" href="#save">Save</a>
        <a className="chip" href="#measurements">Measurements</a>
      </div></div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(340px,1fr)] xl:gap-6">
        <div className="space-y-2.5 lg:sticky lg:top-[84px]">
          <LandmarkCanvas src={imageUrl(id)} width={d.image.width} height={d.image.height} landmarks={lms} editable placing={placing || (calibrating ? "cal" : null)}
            onPlace={place} onMove={move} selected={selected} onSelect={setSelected} extra={calExtra} showLabels={labels} showPoints={points}
            measurements={preview} showLines={lines} activeMeasurement={activeM} className="lg:mx-auto lg:max-h-[calc(100dvh-190px)]" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
              <span className="flex items-center gap-1.5"><i className="legend-dot bg-[#16a34a]" /> confident</span>
              <span className="flex items-center gap-1.5"><i className="legend-dot bg-[#d97706]" /> check</span>
              <span className="flex items-center gap-1.5"><i className="legend-dot bg-[#dc2626]" /> low – review</span>
              <span className="flex items-center gap-1.5"><i className="legend-dot bg-[#2563eb]" /> clinician-corrected</span>
            </div>
            <div className="seg" role="group" aria-label="Overlay">
              <button type="button" aria-pressed={points} onClick={() => setPoints(!points)}>Points</button>
              <button type="button" aria-pressed={lines} onClick={() => setLines(!lines)}>Lines</button>
              <button type="button" aria-pressed={labels} onClick={() => setLabels(!labels)}>Labels</button>
            </div>
          </div>
          <p className="hidden text-[11px] text-muted md:block">Fine correction: click a point, then use the arrow keys (Shift for 10 px). Press ] or [ to step between landmarks.</p>
          {activeM && <p className="text-xs text-brand-deep">Showing on the photo: <b>{preview.find((m) => m.id === activeM)?.name}</b>. Tap it again in the list to hide.</p>}
        </div>

        <div className="space-y-3">
          <aside className="space-y-3 text-sm">
          <div id="review" className="card space-y-2">
            <h2 className="h2">Review</h2>
            {(photo.source === "import" || photo.source === "upload") && (
              <p className="text-xs">
                <span className="badge-import mr-1.5">{photo.source === "import" ? "Imported, retrospective" : "Uploaded photo"}</span>
                {describeCamera(photo.exif) || "No camera details"}
              </p>
            )}
            {quality && (
              <div>
                <p>Capture quality: <b>{quality.score}%</b> {d.image.quality_passed ? <span className="text-emerald-700">(passed)</span> : <span className="text-amber-700">(override: {d.image.override_reason})</span>}</p>
                <div className="meter mt-2" aria-hidden><span style={{ width: `${Math.max(0, Math.min(100, quality.score))}%` }} /></div>
              </div>
            )}
            {lowConf.length > 0 && <p className="rounded-2xl bg-red-50 p-2 text-red-800">{lowConf.length} low-confidence landmark(s) need review: {lowConf.map((l) => `${l.abbreviation} ${l.side !== "midline" ? l.side : ""}`).join(", ")}</p>}
            {missing.length > 0 && (
              <div>
                <p className="mb-1">Landmarks to place manually ({missing.length}):</p>
                <div className="flex flex-wrap gap-1">{missing.map((m) => (
                  <button key={m.id} title={m.definition} onClick={() => { setCalibrating(false); setPlacing(placing === m.id ? null : m.id); }}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${placing === m.id ? "border-brand bg-brand text-white" : "border-line bg-white text-brand-deep"}`}>{m.abbreviation}{m.side !== "midline" ? ` ${m.side}` : ""}</button>))}
                </div>
                {placing && <p className="mt-1 text-xs text-brand-deep">Click the image to place: {defs.find((x) => x.id === placing)?.name} – {defs.find((x) => x.id === placing)?.definition}</p>}
              </div>
            )}
            {selected && <p className="text-xs text-muted">Selected: {lms.find((l) => l.id === selected)?.name} (drag to correct)</p>}
          </div>

          <div id="calibration" className="card space-y-2">
            <h2 className="h2">Calibration</h2>
            <p>Status: <b>{cal.kind === "none" ? "Uncalibrated – ratios and angles only" : cal.method === "card" ? `Calibration card (${cal.mmPerPx.toFixed(4)} mm/px${cal.tiltPct != null ? `, edges within ${cal.tiltPct}%` : ""})` : `Scale reference (${cal.knownMm} mm, ${cal.mmPerPx.toFixed(4)} mm/px)`}</b></p>
            {cardMsg && <p className={`rounded-xl p-2.5 text-xs ${cardMsg.tone === "good" ? "bg-emerald-50 text-emerald-900" : cardMsg.tone === "warn" ? "bg-amber-50 text-amber-900" : "bg-[#f6f3fc] text-ink"}`} role="status">{cardMsg.text}</p>}
            {!calibrating ? (
              <div className="flex flex-wrap gap-2">
                <button className="btn-primary" disabled={scanning} onClick={() => findCard(false)}>{scanning ? "Looking for the card…" : "Find calibration card"}</button>
                <button className="btn-secondary" onClick={() => { setPlacing(null); setCalPts([]); setCalibrating(true); setCardMsg(null); }}>Set scale by hand</button>
              </div>
            ) : (
              <div className="space-y-2 rounded-2xl bg-[#f6f3fc] p-3">
                <p className="text-xs">Click two points a known distance apart in the facial plane (a ruler, scale sticker or calibration card), then enter the true distance.</p>
                <div className="flex items-center gap-2"><input className="input w-24" type="number" value={calMm} onChange={(e) => setCalMm(e.target.value)} /> mm
                  <button className="btn-primary" onClick={applyCalibration}>Apply</button><button className="btn-secondary" onClick={() => setCalibrating(false)}>Cancel</button></div>
              </div>
            )}
            {cal.kind === "none" && !calibrating && <p className="text-xs text-muted">Angles and ratios are shown now. Millimetre values need the <Link className="link" href="/calibration-card">printed calibration card</Link> or a ruler in the photo, held beside the face in the same plane.</p>}
            {cal.kind !== "none" && <button className="link text-xs" onClick={() => { setCal({ kind: "none" }); setCardMsg(null); }}>Remove calibration</button>}
          </div>

          <div id="save" className="card space-y-2">
            <h2 className="h2">Save</h2>
            {dirty && <input className="input" placeholder="Reason for correction (required)" value={reason} onChange={(e) => setReason(e.target.value)} />}
            <button className="btn-primary w-full" onClick={save}>{dirty ? "Save corrected landmarks & measurements" : "Save measurements"}</button>
            {msg && <p className="text-xs text-ink">{msg}</p>}
            <details className="text-xs text-muted"><summary>Landmark versions ({d.landmarkSets.length})</summary>
              <ul className="mt-1 space-y-1">{d.landmarkSets.map((s) => <li key={s.id}>{formatDateTime(s.created_at)} · {s.source} · {s.created_by}{s.reason ? ` · “${s.reason}”` : ""}</li>)}</ul>
            </details>
          </div>

      <section id="measurements" className="card">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="h2">Measurements {dirty && <span className="text-xs font-normal text-amber-700">(live preview – not yet saved)</span>}</h2>
          <label className="text-xs text-muted">Reference population{" "}
            <select className="input inline-block w-auto" value={population} onChange={(e) => setPopulation(e.target.value)}>
              <option value="">All loaded (Indian default)</option>{populations(refs).map((p) => <option key={p}>{p}</option>)}
            </select></label></div>
        <MeasurementTable results={preview} sex={sex} extraRefs={refs} population={population || undefined} activeId={activeM} onActivate={setActiveM} />
        {mod.planned.length > 0 && <p className="mt-3 text-xs text-muted">Not yet automated (record as findings): {mod.planned.join("; ")}.</p>}
      </section>
          </aside>
        </div>
      </div>

      {auditRows && (
        <section className="card text-xs">
          <h2 className="h2 mb-2">Audit history</h2>
          <ul className="space-y-1">{auditRows.map((a, i) => <li key={i} className="font-mono">{a.at} · {a.actor} · {a.action} {a.detail_json ?? ""}</li>)}</ul>
        </section>
      )}
    </div>
  );
}

function download(b: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(b); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function readPhotoSource(json: string | null): { source: string; exif: CameraExif | null } {
  try {
    const c = json ? (JSON.parse(json) as { source?: string; exif?: CameraExif | null }) : {};
    return { source: c.source ?? "live", exif: c.exif ?? null };
  } catch { return { source: "live", exif: null }; }
}
