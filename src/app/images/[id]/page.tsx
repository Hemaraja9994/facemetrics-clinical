"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import LandmarkCanvas, { isLowConf } from "@/components/LandmarkCanvas";
import ExportSheet from "@/components/ExportSheet";
import MeasurementTable from "@/components/MeasurementTable";
import { api, imageUrl } from "@/lib/client/api";
import { landmarksForView, MAPPING_VERSION } from "@/lib/landmarks/catalog";
import { evaluate, landmarksToPointMap, scaleCalibration } from "@/lib/measure/engine";
import { MODULE_BY_ID, VIEW_LABELS } from "@/lib/modules/registry";
import type { CalibrationStatus, Landmark, MeasurementResult, ModuleId, Point, QualityReport, ReferenceRange, ViewId } from "@/lib/types";
import { populations, rowToRange, type ReferenceRow } from "@/lib/reference/india";

interface LS { id: string; parent_id: string | null; source: string; model_version: string | null; landmarks_json: string; reason: string | null; created_by: string; created_at: string }
interface Data {
  image: { id: string; session_id: string; view: ViewId; width: number; height: number; captured_at: string; quality_json: string | null; quality_passed: number; override_reason: string | null; subject_id: string; module: ModuleId; timepoint: string; subject_sex: string };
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
  const [refs, setRefs] = useState<ReferenceRange[]>([]);
  const [population, setPopulation] = useState("");
  const [pinned, setPinned] = useState(false);
  const [exporting, setExporting] = useState(false);
  const history = useRef<Landmark[][]>([]);
  const lmsRef = useRef<Landmark[]>([]);
  useEffect(() => { lmsRef.current = lms; }, [lms]);
  const snapshot = useCallback(() => { history.current = [...history.current.slice(-49), lmsRef.current]; }, []);
  const undo = useCallback(() => {
    const prev = history.current.pop();
    if (prev) { setLms(prev); setDirty(true); }
  }, []);
  const nudge = useCallback((lid: string, dx: number, dy: number) => {
    setLms((prev) => prev.map((l) => (l.id === lid ? { ...l, x: l.x + dx, y: l.y + dy, confidence: 1, visibility: "visible", source: l.source === "clinician" ? "clinician" : "auto_corrected" } : l)));
    setDirty(true);
  }, []);
  // Keyboard: arrows nudge the selected landmark 1 px (Shift: 5 px); Ctrl/Cmd-Z undoes the last move.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA")) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); return; }
      if (!selected) return;
      const step = e.shiftKey ? 5 : 1;
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (!d) return;
      e.preventDefault();
      if (!e.repeat) snapshot();
      nudge(selected, d[0], d[1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, undo, nudge, snapshot]);
  useEffect(() => { if (new URLSearchParams(window.location.search).get("export") === "1") queueMicrotask(() => setExporting(true)); }, []);
  useEffect(() => { api<ReferenceRow[]>("/api/references").then((r) => setRefs(r.map(rowToRange))).catch(() => {}); }, []);

  function apply(data: Data) {
    setD(data);
    const cur = data.landmarkSets[0];
    setLms(cur ? (JSON.parse(cur.landmarks_json) as Landmark[]) : []);
    setCal(data.measurementSet ? (JSON.parse(data.measurementSet.calibration_json) as CalibrationStatus) : { kind: "none" });
    setDirty(false);
    history.current = [];
  }
  const load = () => api<Data>(`/api/images/${id}`).then(apply);
  useEffect(() => {
    let alive = true;
    api<Data>(`/api/images/${id}`).then((data) => alive && apply(data)).catch((e) => alive && setMsg(e.message));
    return () => { alive = false; };
  }, [id]);

  const view = d?.image.view;
  const mod = d ? MODULE_BY_ID[d.image.module] : null;
  const preview: MeasurementResult[] = useMemo(() => (mod && view ? evaluate(mod.measurements, { view, pts: landmarksToPointMap(lms) }, cal) : []), [mod, view, lms, cal]);
  if (!d || !mod || !view) return <p className={msg ? "text-red-700" : "text-slate-500"}>{msg || "Loading…"}</p>;

  const quality: QualityReport | null = d.image.quality_json ? JSON.parse(d.image.quality_json) : null;
  const defs = landmarksForView(view);
  const missing = defs.filter((def) => !lms.find((l) => l.id === def.id));
  const lowConf = lms.filter(isLowConf);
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
    snapshot();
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
      ctx.fillStyle = l.source !== "auto" ? "#1f8a8a" : l.confidence < 0.6 ? "#e4b15a" : "#3dccc7";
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

  const calExtra = calPts.length ? (
    <g>{calPts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={Math.max(4, d.image.width / 300)} fill="#e4b15a" stroke="#07131c" />)}
      {calPts.length === 2 && <line x1={calPts[0].x} y1={calPts[0].y} x2={calPts[1].x} y2={calPts[1].y} stroke="#e4b15a" strokeWidth={Math.max(2, d.image.width / 600)} />}</g>
  ) : null;
  const calibrated = cal.kind !== "none";
  const sel = lms.find((l) => l.id === selected);
  const reasonFor = (l: Landmark) => l.visibility !== "visible"
    ? `${l.name}: the point looks occluded or outside the face contour (confidence ${l.confidence.toFixed(2)}); drag it to the correct position or confirm it.`
    : `${l.name}: model confidence ${l.confidence.toFixed(2)} is below 0.60, usually from shadow, hair or head rotation; check and drag if needed.`;
  const actions = (
    <>
      <button className="btn-primary" onClick={save}>{dirty ? "Accept corrections" : "Accept view"}</button>
      <Link className="btn-secondary" href={`/sessions/${d.image.session_id}/capture/${view}`}>Retake</Link>
      <button className="btn-secondary" onClick={() => { const t = lowConf[0] ?? lms[0]; if (t) setSelected(t.id); setLabels(true); }}>Correct landmark</button>
      <Link className="btn-secondary" href={`/subjects/${d.image.subject_id}/compare`}>Compare</Link>
      <button className="btn-secondary" onClick={() => setExporting(true)}>Export</button>
    </>
  );

  return (
    <div className="space-y-4 pb-24 xl:pb-0">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">{VIEW_LABELS[view]} · {mod.name}</h1>
          <p className="text-sm text-[var(--text-muted)]">Subject <Link className="num underline" href={`/subjects/${d.image.subject_id}`}>{d.image.subject_id}</Link> · session <Link className="num underline" href={`/sessions/${d.image.session_id}`}>{d.image.session_id}</Link> · {d.image.timepoint} · <span className="num">{d.image.captured_at}</span></p>
        </div>
        <div className="no-print hidden gap-2 xl:flex">{actions}</div>
      </div>

      <div className="grid gap-[var(--gap)] xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-3 xl:sticky xl:top-24 xl:self-start">
          <div className="relative">
            <LandmarkCanvas src={imageUrl(id)} width={d.image.width} height={d.image.height} landmarks={lms} editable placing={placing || (calibrating ? "cal" : null)}
              onPlace={place} onMove={move} selected={selected} onSelect={(lid) => { snapshot(); setSelected(lid); }} extra={calExtra} showLabels={labels} />
            {/* persistent calibration status on a solid plate */}
            <span className={`paper absolute left-3 top-3 px-3 py-1.5 text-xs font-semibold ${calibrated ? "" : "!bg-[#fbf1de] !text-[#5a3d07]"}`}>
              {calibrated ? `Scale reference — mm (${cal.knownMm} mm)` : "Uncalibrated — ratios only"}
            </span>
          </div>
          <div className="glass flex flex-wrap items-center gap-3 p-3 text-xs text-[var(--text-muted)]">
            <span className="flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--teal-bright)]" /> detected</span>
            <span className="flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-full border-2 border-[var(--gold)]" /> low confidence – review</span>
            <span className="flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--paper)]" /> clinician placed / corrected</span>
            <span>Arrow keys nudge 1 px (Shift 5 px) · Ctrl/Cmd-Z undo</span>
            <label className="ml-auto flex min-h-[44px] items-center gap-2"><input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} /> labels</label>
          </div>
          {sel && <p className="glass p-3 text-sm">Selected <b className="text-[var(--paper)]">{sel.name}</b> · <span className="num">x {sel.x.toFixed(1)}, y {sel.y.toFixed(1)}</span> · drag, or use the arrow keys.</p>}
        </div>

        <aside className={`space-y-3 text-sm ${pinned ? "md:sticky md:bottom-0 md:z-10 md:max-h-[55vh] md:overflow-y-auto xl:static xl:max-h-none" : ""}`}>
          <section className="card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="h2">Measurements {dirty && <span className="chip chip-gold ml-1 align-middle">live preview</span>}</h2>
              <button className="btn-secondary hidden px-3 text-xs md:inline-flex xl:hidden" onClick={() => setPinned((p) => !p)} aria-pressed={pinned}>{pinned ? "Unpin" : "Pin"}</button>
            </div>
            <label className="label" htmlFor="pop">Reference population</label>
            <select id="pop" className="input" value={population} onChange={(e) => setPopulation(e.target.value)}>
              <option value="">All loaded (Indian default)</option>{populations(refs).map((p) => <option key={p}>{p}</option>)}
            </select>
            <MeasurementTable results={preview} sex={sex} extraRefs={refs} population={population || undefined} />
            {mod.planned.length > 0 && <p className="text-xs text-[var(--text-faint)]">Not yet automated (record as findings): {mod.planned.join("; ")}.</p>}
          </section>

          <section className="card space-y-2">
            <h2 className="h2">Review</h2>
            {quality && <p>Capture quality <span className="num font-semibold text-[var(--paper)]">{quality.score}%</span> {d.image.quality_passed ? <span className="chip chip-ok">accepted</span> : <span className="chip chip-gold">override: {d.image.override_reason}</span>}</p>}
            {lowConf.length > 0 && (
              <ul className="space-y-1">{lowConf.map((l) => (
                <li key={l.id}><button className="w-full rounded-xl border border-[var(--gold)] bg-[rgba(228,177,90,0.12)] p-2 text-left text-[#f3d7a6]" onClick={() => setSelected(l.id)}>{reasonFor(l)}</button></li>
              ))}</ul>
            )}
            {missing.length > 0 && (
              <div>
                <p className="mb-1">Place manually ({missing.length}):</p>
                <div className="flex flex-wrap gap-1">{missing.map((m) => (
                  <button key={m.id} title={m.definition} onClick={() => { setCalibrating(false); setPlacing(placing === m.id ? null : m.id); }}
                    className={`chip min-h-[44px] ${placing === m.id ? "glass-selected !bg-[var(--glass-strong)]" : ""}`}>{m.abbreviation}{m.side !== "midline" ? ` ${m.side}` : ""}</button>))}
                </div>
                {placing && <p className="mt-1 text-xs text-[var(--teal-bright)]">Tap the image to place {defs.find((x) => x.id === placing)?.name}: {defs.find((x) => x.id === placing)?.definition}</p>}
              </div>
            )}
          </section>

          <section className="card space-y-2">
            <h2 className="h2">Calibration</h2>
            <p className="text-[var(--text-muted)]">{calibrated ? <>Scale reference <span className="num">{cal.knownMm} mm · {cal.mmPerPx.toFixed(4)} mm/px</span></> : "Uncalibrated: angles, ratios and normalised values only. Millimetres stay hidden."}</p>
            {!calibrating ? (
              <button className="btn-secondary w-full" onClick={() => { setPlacing(null); setCalPts([]); setCalibrating(true); }}>Set scale from ruler in photo</button>
            ) : (
              <div className="space-y-2 rounded-xl border border-[var(--gold)] p-3">
                <p className="text-xs">Tap two points on a ruler held in the facial plane, then enter the true distance.</p>
                <div className="flex items-center gap-2"><input className="input num w-24" type="number" value={calMm} onChange={(e) => setCalMm(e.target.value)} aria-label="Known distance in millimetres" /> mm
                  <button className="btn-primary" onClick={applyCalibration}>Apply</button><button className="btn-secondary" onClick={() => setCalibrating(false)}>Cancel</button></div>
              </div>
            )}
            {calibrated && <button className="text-xs underline" onClick={() => setCal({ kind: "none" })}>Remove calibration</button>}
          </section>

          <section className="card space-y-2">
            <h2 className="h2">Save</h2>
            {dirty && <input className="input" placeholder="Reason for correction (required, kept in audit trail)" value={reason} onChange={(e) => setReason(e.target.value)} />}
            <button className="btn-primary w-full" onClick={save}>{dirty ? "Save corrected landmarks & measurements" : "Save measurements"}</button>
            {msg && <p className="text-xs" role="status">{msg}</p>}
            <details className="text-xs text-[var(--text-muted)]"><summary className="cursor-pointer">Landmark versions ({d.landmarkSets.length}) · audit</summary>
              <ul className="mt-1 space-y-1">{d.landmarkSets.map((s) => <li key={s.id}><span className="num">{s.created_at}</span> · {s.source} · {s.created_by}{s.reason ? ` · “${s.reason}”` : ""}</li>)}</ul>
              <button className="btn-secondary mt-2" onClick={showAudit}>Show full audit history</button>
            </details>
          </section>
        </aside>
      </div>

      {auditRows && (
        <section className="card text-xs">
          <h2 className="h2 mb-2">Audit history</h2>
          <ul className="space-y-1">{auditRows.map((a, i) => <li key={i} className="num">{a.at} · {a.actor} · {a.action} {a.detail_json ?? ""}</li>)}</ul>
        </section>
      )}

      {/* sticky action bar on tablet / phone */}
      <div className="no-print fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(10px,env(safe-area-inset-bottom))] xl:hidden">
        <div className="glass mx-auto flex max-w-5xl gap-2 overflow-x-auto p-2 [&>*]:shrink-0">{actions}</div>
      </div>

      {exporting && (
        <ExportSheet onClose={() => setExporting(false)} items={[
          { label: "Annotated PNG", hint: "photo with landmarks, view, timepoint and calibration status", run: exportAnnotated },
          { label: "Measurement CSV", hint: "this view, with formula, confidence and protocol version", run: exportCsv },
          { label: "JSON bundle", hint: "whole session: landmarks, measurements, metadata, versions", href: `/api/sessions/${d.image.session_id}/export` },
          { label: "Print-ready summary", hint: "black on white, for the clinical file", href: `/sessions/${d.image.session_id}/print` },
        ]} />
      )}
    </div>
  );
}

function download(b: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(b); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
