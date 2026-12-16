"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { History, ImageUp, Loader2, Trash2 } from "lucide-react";
import { PageHero } from "@/components/ui";
import { useBreadcrumb } from "@/components/AppShell";
import { api } from "@/lib/client/api";
import { savePhoto } from "@/lib/client/savePhoto";
import { describeCamera } from "@/lib/exif";
import { STILL_ACCEPT, StillError, type StillResult } from "@/lib/client/still";
import { MODULES, TIMEPOINTS, VIEW_LABELS } from "@/lib/modules/registry";
import type { ViewId } from "@/lib/types";

const VIEWS = Object.keys(VIEW_LABELS) as ViewId[];
const MAX_FILES = 30;
const IMPORT_OVERRIDE = "Retrospective import: photo taken before or outside FaceMetrics guided capture";

interface Row {
  key: string;
  name: string; // shown here only, never saved (file names often hold patient names)
  url: string;
  res: StillResult;
  view: ViewId | "";
  takenAt: string; // datetime-local value
  dateFrom: "camera" | "file" | "edited";
}
interface Group { timepoint: string; days: string }

/** "2019:05:14 10:22:03" (EXIF camera clock) → "2019-05-14T10:22" */
function exifToLocal(s: string | undefined): string | null {
  const m = s && /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})/.exec(s);
  return m && m[1] !== "0000" ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}` : null;
}
function fileToLocal(ms: number): string {
  const d = new Date(ms), p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function dayLabel(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Retrospective import: earlier photos (for example DSLR photos taken before FaceMetrics was used)
 * are checked on this device, grouped by the date they were taken into one session per date, and
 * measured like any other photo. They are marked "Imported, retrospective" everywhere they appear.
 */
export default function ImportPage() {
  const { id } = useParams<{ id: string }>();
  useBreadcrumb([{ label: "Subjects", href: "/subjects" }, { label: id, href: `/subjects/${id}` }, { label: "Import earlier photos" }]);
  const input = useRef<HTMLInputElement>(null);
  const [module, setModule] = useState("rhinoplasty");
  const [procedure, setProcedure] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [groups, setGroups] = useState<Record<string, Group>>({});
  const [over, setOver] = useState(false);
  const [progress, setProgress] = useState("");
  const [skipped, setSkipped] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ sessionId: string; day: string; timepoint: string; count: number }[] | null>(null);

  useEffect(() => () => rows.forEach((r) => URL.revokeObjectURL(r.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  async function addFiles(list: FileList | File[]) {
    setErr(""); setDone(null);
    const files = Array.from(list).slice(0, Math.max(0, MAX_FILES - rows.length));
    if (list.length > files.length) setErr(`Up to ${MAX_FILES} photos can be imported at once. Import the rest afterwards.`);
    const { analyseStill } = await import("@/lib/client/still");
    const bad: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      setProgress(`Checking photo ${i + 1} of ${files.length} on this device…`);
      try {
        const res = await analyseStill(f, "auto");
        const camera = exifToLocal(res.exif?.takenAt);
        const row: Row = { key: `${Date.now()}-${i}-${f.name}`, name: f.name, url: URL.createObjectURL(res.blob), res, view: res.view ?? "", takenAt: camera ?? fileToLocal(f.lastModified), dateFrom: camera ? "camera" : "file" };
        setRows((rs) => [...rs, row].sort((a, b) => a.takenAt.localeCompare(b.takenAt)));
      } catch (e) {
        bad.push(`${f.name}: ${e instanceof StillError ? e.message : "couldn't be read"}`);
      }
    }
    setSkipped((s) => [...s, ...bad]);
    setProgress("");
  }

  const update = async (key: string, patch: Partial<Row>) => {
    if (patch.view) {
      const { recheck } = await import("@/lib/client/still");
      setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch, res: recheck(r.res, patch.view as ViewId) } : r)));
    } else {
      setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)).sort((a, b) => a.takenAt.localeCompare(b.takenAt)));
    }
  };
  const remove = (key: string) => setRows((rs) => { const r = rs.find((x) => x.key === key); if (r) URL.revokeObjectURL(r.url); return rs.filter((x) => x.key !== key); });

  // One session per day the photos were taken; the earliest day defaults to pre-op.
  const byDay = useMemo(() => {
    const m = new Map<string, Row[]>();
    for (const r of rows) { const d = r.takenAt.slice(0, 10); m.set(d, [...(m.get(d) ?? []), r]); }
    return [...m.entries()];
  }, [rows]);
  const groupOf = (day: string, i: number): Group => groups[day] ?? { timepoint: i === 0 ? "pre" : "", days: "" };

  const problems: string[] = [];
  byDay.forEach(([day, rs], i) => {
    if (!groupOf(day, i).timepoint) problems.push(`Choose the timepoint for ${dayLabel(day)}.`);
    if (rs.some((r) => !r.view)) problems.push(`Choose the view for every photo taken on ${dayLabel(day)}.`);
    const seen = new Set<string>();
    for (const r of rs) { if (r.view && seen.has(r.view)) problems.push(`${dayLabel(day)} has two ${VIEW_LABELS[r.view].toLowerCase()} photos. Keep one, or change a view.`); if (r.view) seen.add(r.view); }
  });

  async function importAll() {
    if (problems.length) return;
    setErr("");
    const result: NonNullable<typeof done> = [];
    let n = 0;
    try {
      for (const [i, [day, rs]] of byDay.entries()) {
        const g = groupOf(day, i);
        setProgress(`Creating the ${g.timepoint} session for ${dayLabel(day)}…`);
        const s = await api<{ id: string }>("/api/sessions", { method: "POST", json: {
          subject_id: id, module, timepoint: g.timepoint, procedure: procedure || undefined,
          days_from_surgery: g.days === "" ? undefined : Number(g.days),
          notes: `Imported earlier photos (retrospective), taken ${dayLabel(day)}.`,
        } });
        for (const r of rs) {
          n++;
          setProgress(`Saving photo ${n} of ${rows.length}…`);
          await savePhoto(s.id, r.view as ViewId, {
            blob: r.res.blob, width: r.res.width, height: r.res.height, quality: r.res.quality, landmarks: r.res.landmarks, mesh: r.res.mesh,
            modelVersion: r.res.modelVersion, overrideReason: r.res.quality.passed ? null : IMPORT_OVERRIDE,
            camera: { source: "import", exif: r.res.exif, original: r.res.original, date_from: r.dateFrom, userAgent: navigator.userAgent },
          }, r.takenAt);
        }
        result.push({ sessionId: s.id, day, timepoint: g.timepoint, count: rs.length });
      }
      rows.forEach((r) => URL.revokeObjectURL(r.url));
      setRows([]); setGroups({}); setDone(result);
    } catch (e) {
      setErr(`${(e as Error).message}. ${result.length ? `${result.length} session(s) were already saved and are listed on the subject page.` : ""}`);
    } finally { setProgress(""); }
  }

  return (
    <div className="space-y-4">
      <PageHero icon={<History className="size-8" aria-hidden />} title="Import earlier photos" subtitle={<>Subject <Link className="font-semibold underline" href={`/subjects/${id}`}>{id}</Link> · DSLR or other photos taken before FaceMetrics</>} />

      {done && (
        <section className="card space-y-2 text-sm" aria-live="polite">
          <h2 className="h2">Imported</h2>
          <ul className="space-y-1">{done.map((d) => (
            <li key={d.sessionId}><Link className="link font-semibold" href={`/sessions/${d.sessionId}`}>{dayLabel(d.day)} · {d.timepoint}</Link> · {d.count} photo{d.count > 1 ? "s" : ""}</li>
          ))}</ul>
          <p className="text-muted">Open each photo to check its landmarks. Millimetre values need a scale: set it from a ruler or a known distance in the photo.</p>
        </section>
      )}

      <section className="card grid gap-3 sm:grid-cols-3">
        <label className="block"><span className="label">Module</span>
          <select className="input" value={module} onChange={(e) => setModule(e.target.value)}>{MODULES.map((m) => <option key={m.id} value={m.id}>{m.name}{m.status !== "active" ? ` (${m.status})` : ""}</option>)}</select></label>
        <label className="block sm:col-span-2"><span className="label">Procedure (optional)</span><input className="input" value={procedure} onChange={(e) => setProcedure(e.target.value)} placeholder="e.g. Open septorhinoplasty" /></label>
      </section>

      <div className="drop-zone" data-over={over || undefined}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files?.length) void addFiles(e.dataTransfer.files); }}>
        <ImageUp className="size-6 shrink-0 text-brand" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">Drop earlier photos here, up to {MAX_FILES} at a time</p>
          <p className="text-xs text-muted">JPEGs straight from the camera work best, because they carry the date they were taken. Photos are checked on this device; location and other file details are not saved.</p>
        </div>
        <button type="button" className="btn-secondary" disabled={!!progress} onClick={() => input.current?.click()}>Choose photos</button>
        <input ref={input} type="file" multiple accept={STILL_ACCEPT} className="sr-only" tabIndex={-1} aria-label="Choose earlier photos to import"
          onChange={(e) => { const f = e.target.files; if (f?.length) void addFiles(Array.from(f)); e.target.value = ""; }} />
      </div>

      <div aria-live="polite" className="space-y-2">
        {progress && <p className="flex items-center gap-2 text-sm text-ink"><Loader2 className="size-4 animate-spin text-brand" aria-hidden />{progress}</p>}
        {err && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-800">{err}</p>}
        {skipped.length > 0 && <div className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900"><p className="font-semibold">Not added:</p><ul className="list-disc pl-5">{skipped.map((s) => <li key={s}>{s}</li>)}</ul></div>}
      </div>

      {byDay.map(([day, rs], i) => {
        const g = groupOf(day, i);
        return (
          <section key={day} className="card space-y-3">
            <div className="flex flex-wrap items-end gap-3">
              <h2 className="h2 mr-auto">{dayLabel(day)} <span className="text-sm font-normal text-muted">· {rs.length} photo{rs.length > 1 ? "s" : ""} · one session</span></h2>
              <label className="block"><span className="label">Timepoint</span>
                <select className="input w-auto" value={g.timepoint} onChange={(e) => setGroups({ ...groups, [day]: { ...g, timepoint: e.target.value } })}>
                  <option value="">Choose…</option>{TIMEPOINTS.map((t) => <option key={t}>{t}</option>)}</select></label>
              <label className="block"><span className="label">Days from surgery</span><input className="input w-28" type="number" value={g.days} onChange={(e) => setGroups({ ...groups, [day]: { ...g, days: e.target.value } })} /></label>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {rs.map((r) => (
                <li key={r.key} className="import-row">
                  {/* eslint-disable-next-line @next/next/no-img-element -- local preview of an object URL */}
                  <img src={r.url} alt="" className="import-thumb" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="truncate text-xs font-semibold text-ink" title={r.name}>{r.name}</p>
                    <select className="input" aria-label={`View for ${r.name}`} value={r.view} onChange={(e) => void update(r.key, { view: e.target.value as ViewId })}>
                      <option value="">Choose view…</option>{VIEWS.map((v) => <option key={v} value={v}>{VIEW_LABELS[v]}</option>)}</select>
                    <input className="input" type="datetime-local" aria-label={`Date taken for ${r.name}`} value={r.takenAt} onChange={(e) => e.target.value && void update(r.key, { takenAt: e.target.value, dateFrom: "edited" })} />
                    <p className="text-[11px] text-muted">
                      {r.dateFrom === "camera" ? "Date from the camera" : r.dateFrom === "edited" ? "Date entered here" : <span className="text-[#c2410c]">No camera date: this is the file date, please check</span>}
                      {r.res.view && r.view === r.res.view ? " · view guessed from head position" : ""}
                    </p>
                    <p className="text-[11px] text-muted">{describeCamera(r.res.exif) || "No camera details"} · quality {r.res.quality.score}%{r.res.landmarks.length ? "" : " · no face found, landmarks to place by hand"}</p>
                  </div>
                  <button type="button" className="icon-btn self-start" aria-label={`Remove ${r.name}`} onClick={() => remove(r.key)}><Trash2 className="size-4" aria-hidden /></button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {rows.length > 0 && (
        <section className="card space-y-2 text-sm">
          {problems.length > 0 && <ul className="list-disc pl-5 text-[#c2410c]">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
          <p className="text-muted">These photos are saved as <b>Imported, retrospective</b>. They were not taken with the guided capture, so their quality checks are recorded for information and do not block the import.</p>
          <button className="btn-primary" disabled={!!progress || problems.length > 0} onClick={importAll}>
            Import {rows.length} photo{rows.length > 1 ? "s" : ""} into {byDay.length} session{byDay.length > 1 ? "s" : ""}
          </button>
        </section>
      )}
    </div>
  );
}
