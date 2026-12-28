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
import { Download, FileSpreadsheet, History, Newspaper, Rotate3d, ScanSearch } from "lucide-react";
import dynamic from "next/dynamic";
import SurgicalOverlay, { DEFAULT_OVERLAY } from "@/components/scanner/SurgicalOverlay";
import { detectMeshFromSrc } from "@/lib/client/detectMesh";
import type { MeshXY } from "@/lib/scanner/mesh";
import PublicationExport from "@/components/clinical/PublicationExport";
import { canDecide, useMe } from "@/lib/client/me";
import { CARD, detectCard } from "@/lib/calibration/card";
import { api, imageUrl } from "@/lib/client/api";
import { isFarSide, landmarksForView, MAPPING_VERSION } from "@/lib/landmarks/catalog";
import { customFromResults, evaluate, evaluateCustom, landmarksToPointMap, scaleCalibration } from "@/lib/measure/engine";
import { CALIPER_PAIRS, caliperScale, describeScale, IRIS_DISAGREE_WARN_PCT, IRIS_SOURCE, irisScale, transferScale } from "@/lib/measure/scale";
import { compareCardAndIris } from "@/lib/measure/scaleCheck";
import { usePhotoSrc } from "@/components/PhotoImg";
import { NumbersExplainer } from "@/components/MeasurementTable";
import { Ruler, Trash2 } from "lucide-react";
import { MODULE_BY_ID, VIEW_LABELS } from "@/lib/modules/registry";
import type { CalibrationStatus, CustomDistance, Landmark, MeasurementResult, ModuleId, Point, QualityReport, ReferenceRange, ViewId } from "@/lib/types";
import { populations, rowToRange, type ReferenceRow } from "@/lib/reference/india";
import { formatDate, formatDateTime } from "@/lib/dates";
import { describeCamera, type CameraExif } from "@/lib/exif";

const FaceMesh3D = dynamic(() => import("@/components/pose/FaceMesh3D"), { ssr: false });

interface LS { id: string; parent_id: string | null; source: string; model_version: string | null; landmarks_json: string; mesh_json?: string | null; reason: string | null; created_by: string; created_at: string }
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
  const [surgical, setSurgical] = useState(false);
  const [scanMesh, setScanMesh] = useState<MeshXY[] | null>(null);
  const [cardMsg, setCardMsg] = useState<{ tone: "good" | "warn" | "info"; text: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [custom, setCustom] = useState<CustomDistance[]>([]);
  const [measuring, setMeasuring] = useState(false);
  const [measurePts, setMeasurePts] = useState<Point[]>([]);
  const [scaleTool, setScaleTool] = useState<"" | "caliper">("");
  const [caliperPair, setCaliperPair] = useState("en");
  const [caliperMm, setCaliperMm] = useState("");
  const [transferSrc, setTransferSrc] = useState<{ cal: CalibrationStatus; lms: Landmark[]; label: string } | null>(null);
  const autoScan = useRef(false);
  const me = useMe();
  const photoSrc = usePhotoSrc(id);
  useEffect(() => { api<ReferenceRow[]>("/api/references").then((r) => setRefs(r.map(rowToRange))).catch(() => {}); }, []);
  useEffect(() => {
    if (!surgical || !photoSrc) return;
    let alive = true;
    detectMeshFromSrc(photoSrc).then((found) => { if (alive) setScanMesh(found?.mesh ?? null); }).catch(() => { if (alive) setScanMesh(null); });
    return () => { alive = false; };
  }, [surgical, photoSrc]);

  function apply(data: Data) {
    setD(data);
    const cur = data.landmarkSets[0];
    setLms(cur ? (JSON.parse(cur.landmarks_json) as Landmark[]) : []);
    setCal(data.measurementSet ? (JSON.parse(data.measurementSet.calibration_json) as CalibrationStatus) : { kind: "none" });
    setCustom(data.measurementSet ? customFromResults(JSON.parse(data.measurementSet.results_json) as MeasurementResult[]) : []);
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
      // Other views can borrow the frontal photo's scale through N–Sn.
      if (data.image.view !== "frontal") void loadTransferSource(data.image.session_id, () => alive);
    }).catch((e) => alive && setMsg(e.message));
    return () => { alive = false; };
  }, [id]);

  async function loadTransferSource(sessionId: string, isAlive: () => boolean) {
    try {
      const s = await api<{ images: { id: string; view: ViewId }[] }>(`/api/sessions/${sessionId}`);
      // Newest frontal photo that already has a saved scale.
      const fronts = s.images.filter((i) => (i.view === "frontal" || i.view === "frontal_smile") && i.id !== id).reverse();
      for (const front of fronts) {
        const f = await api<Data>(`/api/images/${front.id}`);
        const fc = f.measurementSet ? (JSON.parse(f.measurementSet.calibration_json) as CalibrationStatus) : null;
        if (!fc || fc.kind !== "scale_reference" || !f.landmarkSets[0]) continue;
        if (isAlive()) setTransferSrc({ cal: fc, lms: JSON.parse(f.landmarkSets[0].landmarks_json) as Landmark[], label: `${VIEW_LABELS[front.view]} photo` });
        return;
      }
    } catch { /* no transfer source */ }
  }

  const view = d?.image.view;
  const mod = d ? MODULE_BY_ID[d.image.module] : null;
  const preview: MeasurementResult[] = useMemo(() => (mod && view ? [...evaluate(mod.measurements, { view, pts: landmarksToPointMap(lms) }, cal), ...evaluateCustom(custom, view, cal)] : []), [mod, view, lms, cal, custom]);
  useBreadcrumb(d && view ? [
    { label: "Subjects", href: "/subjects" },
    { label: d.image.subject_id, href: `/subjects/${d.image.subject_id}` },
    { label: `Session ${d.image.timepoint}`, href: `/sessions/${d.image.session_id}` },
    { label: VIEW_LABELS[view] },
  ] : null);
  if (!d || !mod || !view) return <p className={msg ? "text-red-700" : "text-muted"}>{msg || "Loading…"}</p>;

  const quality: QualityReport | null = d.image.quality_json ? JSON.parse(d.image.quality_json) : null;
  // The far side of an oblique or lateral photo is only guessed by the mesh, so it is neither drawn nor listed.
  const defs = landmarksForView(view).filter((def) => !isFarSide(def.side, view));
  const shownLms = lms.filter((l) => !isFarSide(l.side, view));
  const needed = new Set(mod.measurements.filter((m) => m.views.includes(view)).flatMap((m) => (typeof m.endpoints === "function" ? m.endpoints(view) : m.endpoints)));
  const absent = defs.filter((def) => !lms.find((l) => l.id === def.id));
  const missing = absent.filter((def) => needed.has(def.id));
  const optional = absent.filter((def) => !needed.has(def.id));
  const lowConf = shownLms.filter((l) => l.confidence < 0.6 && l.source === "auto");
  const trAuto = lms.find((l) => l.id === "tr" && l.source === "auto");
  const meshPts = (() => { try { return d.landmarkSets[0]?.mesh_json ? (JSON.parse(d.landmarkSets[0].mesh_json) as [number, number][]) : null; } catch { return null; } })();
  const iris = view === "frontal" || view === "frontal_smile" ? irisScale(meshPts) : null;
  const transfer = transferSrc ? transferScale(transferSrc, lms) : null;
  const caliperChoices = CALIPER_PAIRS.filter((p) => lms.some((l) => l.id === p.a) && lms.some((l) => l.id === p.b));
  const isOblique = view === "right_oblique" || view === "left_oblique";
  const sex = d.image.subject_sex === "M" || d.image.subject_sex === "F" ? d.image.subject_sex : undefined;

  function move(lid: string, p: Point) {
    setLms((prev) => prev.map((l) => (l.id === lid ? { ...l, x: p.x, y: p.y, confidence: 1, visibility: "visible", source: l.source === "clinician" ? "clinician" : "auto_corrected" } : l)));
    setDirty(true);
  }
  function place(p: Point) {
    if (measuring) {
      const next = [...measurePts, p];
      if (next.length === 2) {
        setCustom((c) => [...c, { label: `Distance ${c.length + 1}`, p1: next[0], p2: next[1] }]);
        setMeasurePts([]); setMeasuring(false);
        setMsg("Distance added. Give it a name below, then press Save to keep it with the session.");
      } else setMeasurePts(next);
      return;
    }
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
    const nextMissing = def.id === "tr" ? undefined : missing.filter((m) => m.id !== def.id)[0];
    setPlacing(nextMissing ? nextMissing.id : null);
  }
  function setScale(c: CalibrationStatus, text: string, tone: "good" | "warn" | "info" = "good") {
    setCal(c); setCardMsg({ tone, text }); setScaleTool(""); setCalibrating(false);
  }
  function applyIris() {
    if (!iris) return;
    const warn = iris.disagreePct > IRIS_DISAGREE_WARN_PCT;
    setScale(iris.cal, warn
      ? `Scale estimated from the iris, but the two eyes differ by ${iris.disagreePct.toFixed(0)}%, so one iris edge was probably found poorly. Treat mm as rough, or enter one caliper reading instead. Press Save to keep it.`
      : `Scale estimated from the iris (average adult iris width 11.7 mm). Millimetres are shown as estimates, about ± 8%. For exact values, enter one caliper reading. Press Save to keep it.`, warn ? "warn" : "good");
  }
  function applyCaliper() {
    try {
      const c = caliperScale(lms, caliperPair, Number(caliperMm));
      setScale(c, `Scale set from your caliper reading (${CALIPER_PAIRS.find((p) => p.id === caliperPair)?.label} = ${caliperMm} mm). Press Save to keep it.`);
    } catch (e) { setCardMsg({ tone: "warn", text: (e as Error).message }); }
  }
  function applyTransfer() {
    if (!transfer) return;
    setScale(transfer, `Scale carried over from the ${transferSrc!.label} through N–Sn. Millimetres are estimates (about ± ${transfer.kind === "scale_reference" ? transfer.uncertaintyPct : 10}%), because head tilt changes lengths between photos. Press Save to keep it.`);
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
      await api(`/api/images/${id}/measurements`, { method: "POST", json: { landmark_set_id: lsId, calibration: cal, custom } });
      setReason(""); setMsg("Saved."); await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  function exportCsv() {
    const rows = [["measurement_id", "name", "view", "side", "value", "unit", "normalised_value", "normalised_by", "calibration", "scale_method", "scale_estimated", "scale_uncertainty_pct", "confidence", "flags", "formula", "protocol_version"]];
    const sm = cal.kind === "scale_reference" ? [cal.method ?? "manual", cal.estimated ? "yes" : "no", cal.uncertaintyPct?.toString() ?? ""] : ["", "", ""];
    for (const r of preview) rows.push([r.id, r.name, r.view, r.side, r.value?.toString() ?? "", r.unit, r.normalised?.value.toString() ?? "", r.normalised?.by ?? "", r.calibration, ...sm, r.confidence.toString(), r.flags.join("|"), r.formula, r.protocolVersion]);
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
    for (const m of preview.filter((x) => x.points)) {
      const [a, b] = m.points!;
      ctx.strokeStyle = "#f97316"; ctx.lineWidth = r / 2; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      const t = `${m.name}${m.value !== null ? `: ${m.flags.includes("estimated_scale") ? "≈" : ""}${m.value.toFixed(1)} mm` : ""}`;
      ctx.lineWidth = r / 3; ctx.strokeStyle = "black"; ctx.strokeText(t, (a.x + b.x) / 2 + r, (a.y + b.y) / 2 - r);
      ctx.fillStyle = "#fed7aa"; ctx.fillText(t, (a.x + b.x) / 2 + r, (a.y + b.y) / 2 - r);
    }
    for (const l of shownLms) {
      ctx.fillStyle = l.source !== "auto" ? "#2563eb" : l.confidence < 0.6 ? "#dc2626" : "#16a34a";
      ctx.beginPath(); ctx.arc(l.x, l.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = r / 3; ctx.strokeStyle = "black"; ctx.strokeText(l.abbreviation, l.x + r * 1.6, l.y - r);
      ctx.fillStyle = "white"; ctx.fillText(l.abbreviation, l.x + r * 1.6, l.y - r);
    }
    ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(0, c.height - r * 5, c.width, r * 5);
    ctx.fillStyle = "white";
    ctx.fillText(`${d!.image.subject_id} · ${VIEW_LABELS[view!]} · ${d!.image.timepoint} · ${cal.kind === "none" ? "no mm scale" : cal.estimated ? `scale estimated (${cal.method})` : `scale: ${cal.method ?? "ruler"}`} · FaceMetrics Clinical`, r * 2, c.height - r * 1.8);
    c.toBlob((b) => b && download(b, `facemetrics-${id}-annotated.png`), "image/png");
  }
  async function showAudit() { setAuditRows(await api<AuditRow[]>(`/api/audit?type=image&id=${id}`)); }

  const photo = readPhotoSource(d.image.camera_json);
  const cardMarks = cal.kind === "scale_reference" && cal.method === "card" && cal.markers?.length === 3 ? (() => {
    const [o, x, y] = cal.markers!; const r = Math.max(6, d.image.width / 120), sw = Math.max(2, d.image.width / 500);
    return <g><polyline points={`${x.x},${x.y} ${o.x},${o.y} ${y.x},${y.y}`} fill="none" stroke="#10b981" strokeWidth={sw} strokeDasharray={`${sw * 3} ${sw * 2}`} />
      {[o, x, y].map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={r} fill="none" stroke="#10b981" strokeWidth={sw} />)}</g>;
  })() : null;
  const sw = Math.max(2, d.image.width / 600), dot = Math.max(4, d.image.width / 220);
  const measureExtra = measurePts.length ? <circle cx={measurePts[0].x} cy={measurePts[0].y} r={dot} fill="#f97316" stroke="white" strokeWidth={sw / 2} /> : null;
  const irisExtra = cal.kind === "scale_reference" && (cal.method === "iris" || cal.method === "caliper" || cal.method === "transfer") ? (
    <g pointerEvents="none"><line x1={cal.p1.x} y1={cal.p1.y} x2={cal.p2.x} y2={cal.p2.y} stroke="#10b981" strokeWidth={sw} strokeDasharray={`${sw * 3} ${sw * 2}`} />
      {[cal.p1, cal.p2].map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={dot * 0.8} fill="none" stroke="#10b981" strokeWidth={sw} />)}</g>
  ) : null;
  const calExtra = calPts.length ? (
    <g>{calPts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={Math.max(4, d.image.width / 220)} fill="#a855f7" stroke="white" />)}
      {calPts.length === 2 && <line x1={calPts[0].x} y1={calPts[0].y} x2={calPts[1].x} y2={calPts[1].y} stroke="#a855f7" strokeWidth={Math.max(2, d.image.width / 600)} />}</g>
  ) : <>{cardMarks}{irisExtra}{measureExtra}</>;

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
          <Link className="btn-ghost-dark" href={`/studio-3d?image=${id}`}><Rotate3d className="size-4" aria-hidden /> 3D studio</Link>
          <Link className="btn-ghost-dark" href={`/scanner?image=${id}`}><ScanSearch className="size-4" aria-hidden /> Surgical scanner</Link>
          <button className="btn-ghost-dark" onClick={showAudit}><History className="size-4" aria-hidden /> Audit</button>
        </>}
      />
      <JourneyBar subjectId={d.image.subject_id} sessionId={d.image.session_id} current="landmarks" refreshKey={`${d.landmarkSets.length}:${d.measurementSet?.id ?? ""}`} />
      {view3d && photoSrc && <FaceMesh3D src={photoSrc} width={d.image.width} height={d.image.height} landmarks={view3d} onClose={() => setView3d(null)} />}
      {publishing && <PublicationExport imageId={id} subjectId={d.image.subject_id} width={d.image.width} height={d.image.height} landmarks={lms} onClose={() => setPublishing(false)} />}
      <div className="lg:hidden"><div className="chip-row">
        <a className="chip" href="#review">Review</a>
        <a className="chip" href="#calibration">Scale</a>
        <a className="chip" href="#measure-tool">Measure</a>
        <a className="chip" href="#save">Save</a>
        <a className="chip" href="#measurements">Measurements</a>
      </div></div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(340px,1fr)] xl:gap-6">
        <div className="space-y-2.5 lg:sticky lg:top-[84px]">
          <LandmarkCanvas src={imageUrl(id)} width={d.image.width} height={d.image.height} landmarks={shownLms} editable placing={placing || (calibrating ? "cal" : measuring ? "measure" : null)}
            onPlace={place} onMove={move} selected={selected} onSelect={setSelected} extra={calExtra} showLabels={labels} showPoints={points}
            overlay={surgical && scanMesh ? <SurgicalOverlay mesh={scanMesh} width={d.image.width} height={d.image.height} flags={DEFAULT_OVERLAY} /> : null}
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
              <button type="button" aria-pressed={surgical} onClick={() => setSurgical(!surgical)}>Surgical overlay</button>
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
            {lowConf.length > 0 && <p className="rounded-2xl bg-red-50 p-2 text-red-800">{lowConf.length} point(s) to check (the finder was unsure): {lowConf.map((l) => `${l.abbreviation}${l.side !== "midline" ? ` ${l.side}` : ""}`).join(", ")}. Drag each onto the right spot.</p>}
            {trAuto && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-2.5 text-amber-950">
                <p className="text-xs"><b>Hairline (Tr*) is a guess.</b> The face mesh stops above the eyebrows and cannot see the hairline, so face-thirds use an estimate until you place it.</p>
                <button className="btn-primary mt-2" onClick={() => { setCalibrating(false); setMeasuring(false); setPlacing("tr"); }}>{placing === "tr" ? "Now tap the hairline on the photo" : "Place hairline (Tr) by hand"}</button>
              </div>
            )}
            {missing.length > 0 && (
              <div>
                <p className="mb-1">Points this surgery needs, to place by hand ({missing.length}):</p>
                <div className="flex flex-wrap gap-1">{missing.map((m) => (
                  <button key={m.id} title={m.definition} onClick={() => { setCalibrating(false); setMeasuring(false); setPlacing(placing === m.id ? null : m.id); }}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${placing === m.id ? "border-brand bg-brand text-white" : "border-line bg-white text-brand-deep"}`}>{m.abbreviation}{m.side !== "midline" ? ` ${m.side}` : ""}</button>))}
                </div>
              </div>
            )}
            {placing && <p className="mt-1 text-xs text-brand-deep">Click the image to place: {defs.find((x) => x.id === placing)?.name} – {defs.find((x) => x.id === placing)?.definition}</p>}
            {optional.length > 0 && (
              <details className="text-xs text-muted"><summary className="cursor-pointer">Optional points used by other surgeries ({optional.length})</summary>
                <div className="mt-1.5 flex flex-wrap gap-1">{optional.map((m) => (
                  <button key={m.id} title={m.definition} onClick={() => { setCalibrating(false); setMeasuring(false); setPlacing(placing === m.id ? null : m.id); }}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] ${placing === m.id ? "border-brand bg-brand text-white" : "border-line bg-white text-muted"}`}>{m.abbreviation}{m.side !== "midline" ? ` ${m.side}` : ""}</button>))}
                </div>
              </details>
            )}
            {selected && <p className="text-xs text-muted">Selected: {lms.find((l) => l.id === selected)?.name} (drag to correct)</p>}
          </div>

          <div id="calibration" className="card space-y-2">
            <h2 className="h2">Scale for millimetres</h2>
            <p className={`rounded-xl px-2.5 py-2 text-xs ${cal.kind === "none" ? "bg-[#f6f3fc] text-ink" : cal.estimated ? "bg-amber-50 text-amber-950" : "bg-emerald-50 text-emerald-900"}`}><b>{describeScale(cal)}</b></p>
            {cardMsg && <p className={`rounded-xl p-2.5 text-xs ${cardMsg.tone === "good" ? "bg-emerald-50 text-emerald-900" : cardMsg.tone === "warn" ? "bg-amber-50 text-amber-900" : "bg-[#f6f3fc] text-ink"}`} role="status">{cardMsg.text}</p>}
            {(() => { const chk = iris ? compareCardAndIris(cal, iris.cal.kind === "scale_reference" ? iris.cal.mmPerPx : null) : null; return chk?.mismatch ? <p className="rounded-xl bg-amber-50 p-2.5 text-xs text-amber-950" role="status">Scale mismatch: the card or ruler differs from the iris estimate by {chk.divergePct.toFixed(0)}%. Check the card is in the facial plane, or use one caliper reading. Millimetre values show a ± margin.</p> : null; })()}
            {!calibrating && scaleTool === "" && (
              <div className="grid gap-2 sm:grid-cols-2">
                <button className="btn-secondary justify-start" onClick={() => { setPlacing(null); setMeasuring(false); setCardMsg(null); setScaleTool("caliper"); setCaliperPair(caliperChoices[0]?.id ?? "en"); }} disabled={!caliperChoices.length}>Enter a caliper reading <span className="ml-auto text-[10px] font-semibold text-emerald-700">exact</span></button>
                <button className="btn-secondary justify-start" disabled={scanning} onClick={() => findCard(false)}>{scanning ? "Looking for the card…" : "Find calibration card"} <span className="ml-auto text-[10px] font-semibold text-emerald-700">exact</span></button>
                <button className="btn-secondary justify-start" onClick={() => { setPlacing(null); setMeasuring(false); setCalPts([]); setCalibrating(true); setCardMsg(null); }}>Ruler in the photo <span className="ml-auto text-[10px] font-semibold text-emerald-700">exact</span></button>
                {iris && <button className="btn-secondary justify-start" onClick={applyIris}>Estimate from the iris <span className="ml-auto text-[10px] font-semibold text-amber-700">≈ ± 8%</span></button>}
                {transfer && <button className="btn-secondary justify-start" onClick={applyTransfer}>Use the {transferSrc!.label}&apos;s scale <span className="ml-auto text-[10px] font-semibold text-amber-700">estimate</span></button>}
              </div>
            )}
            {scaleTool === "caliper" && (
              <div className="space-y-2 rounded-2xl bg-[#f6f3fc] p-3">
                <p className="text-xs">Measure one distance on the patient with a caliper and type it here. The app uses it to scale the whole photo.</p>
                <select className="input" value={caliperPair} onChange={(e) => setCaliperPair(e.target.value)}>{caliperChoices.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
                <div className="flex flex-wrap items-center gap-2"><input className="input w-28" type="number" inputMode="decimal" step="0.1" placeholder="e.g. 32.5" value={caliperMm} onChange={(e) => setCaliperMm(e.target.value)} /> mm
                  <button className="btn-primary" onClick={applyCaliper}>Apply</button><button className="btn-secondary" onClick={() => setScaleTool("")}>Cancel</button></div>
                <p className="text-[11px] text-muted">Check the two points of that pair sit exactly where you placed the caliper tips.</p>
              </div>
            )}
            {calibrating && (
              <div className="space-y-2 rounded-2xl bg-[#f6f3fc] p-3">
                <p className="text-xs">Click two points a known distance apart on a ruler or card held beside the face, then enter that distance.</p>
                <div className="flex flex-wrap items-center gap-2"><input className="input w-24" type="number" value={calMm} onChange={(e) => setCalMm(e.target.value)} /> mm
                  <button className="btn-primary" onClick={applyCalibration}>Apply</button><button className="btn-secondary" onClick={() => setCalibrating(false)}>Cancel</button></div>
              </div>
            )}
            {cal.kind === "none" && !calibrating && scaleTool === "" && <p className="text-xs text-muted">Angles and ratios need no scale. For millimetres, a caliper reading, the <Link className="link" href="/calibration-card">printed card</Link> or a ruler gives exact values. {iris && <> The iris estimate needs nothing extra but is approximate (adult iris width 11.71 ± 0.42 mm, Rüfer et al. 2005, <a className="link" href={`https://doi.org/${IRIS_SOURCE.doi}`} target="_blank" rel="noreferrer">source</a>).</>}{!iris && isOblique && transfer && <> Or use the frontal photo&apos;s scale, carried over through N–Sn.</>}</p>}
            {cal.kind !== "none" && <button className="link text-xs" onClick={() => { setCal({ kind: "none" }); setCardMsg(null); }}>Remove scale</button>}
          </div>

          <div id="measure-tool" className="card space-y-2">
            <h2 className="h2 flex items-center gap-2"><Ruler className="size-4" aria-hidden /> Measure on the photo</h2>
            <p className="text-xs text-muted">Like a caliper on an X-ray: click two points, get the distance. {cal.kind === "none" ? "Set a scale above to see it in mm." : cal.estimated ? "Shown in mm, marked ≈ because the scale is an estimate." : "Shown in mm."}</p>
            <button className={measuring ? "btn-primary w-full" : "btn-secondary w-full"} onClick={() => { setPlacing(null); setCalibrating(false); setMeasurePts([]); setMeasuring(!measuring); }}>
              {measuring ? (measurePts.length ? "Now click the second point" : "Click the first point on the photo (tap again to cancel)") : "Add a distance"}</button>
            {custom.length > 0 && (
              <ul className="space-y-1.5">{preview.filter((m) => m.id.startsWith("custom_")).map((m, i) => (
                <li key={m.id} className="flex items-center gap-2">
                  <input className="input min-w-0 flex-1 py-1 text-xs" aria-label="Name of this distance" value={custom[i]?.label ?? ""} onChange={(e) => setCustom((c) => c.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                  <button type="button" className="value-pill shrink-0 text-[0.8rem]" onClick={() => setActiveM(activeM === m.id ? null : m.id)}>{m.value !== null ? `${m.flags.includes("estimated_scale") ? "≈ " : ""}${m.value.toFixed(1)} mm` : "no scale"}</button>
                  <button type="button" className="text-muted hover:text-red-700" aria-label={`Remove ${m.name}`} onClick={() => setCustom((c) => c.filter((_, j) => j !== i))}><Trash2 className="size-4" /></button>
                </li>))}
              </ul>
            )}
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
            <select className="input inline-block w-auto max-w-full" value={population} onChange={(e) => setPopulation(e.target.value)}>
              <option value="">All references</option>
              <option value="__south_india">South Indian / Indian</option>
              <option value="__global">Global / Aesthetic ideals</option>
              {populations(refs).map((p) => <option key={p}>{p}</option>)}
            </select></label></div>
        {preview.length > 0 && <NumbersExplainer />}
        <MeasurementTable results={preview} sex={sex} extraRefs={refs} population={population || undefined} activeId={activeM} onActivate={setActiveM}
          emptyText={isOblique ? "Oblique photos are for visual review. Measurements come from the frontal, lateral and basal photos. You can still measure any distance yourself with “Measure on the photo”." : undefined} />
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
