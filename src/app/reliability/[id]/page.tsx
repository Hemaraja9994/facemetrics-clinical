"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Download, Eye, Plus } from "lucide-react";
import { PageHero } from "@/components/ui";
import { useBreadcrumb } from "@/components/AppShell";
import BlandAltmanPlot from "@/components/BlandAltmanPlot";
import { api } from "@/lib/client/api";
import { formatDate } from "@/lib/dates";
import { MODULE_BY_ID, VIEW_LABELS } from "@/lib/modules/registry";
import { agreementCsv, interRater, intraRater, repeatAvailableFrom, type MeasureAgreement, type RatingRow } from "@/lib/reliability";
import { iccBand } from "@/lib/stats/reliability";
import type { MeasurementResult, ModuleId, ViewId } from "@/lib/types";

interface Study { id: string; name: string; module: ModuleId; view: ViewId; min_gap_days: number; created_at: string; created_by: string }
interface Item { id: string; code: string; image_id: string }
interface Rating { item_id: string; rater_email: string; round: 1 | 2; created_at: string; results_json?: string; code?: string }
interface Data { study: Study; items: Item[]; ratings: Rating[]; me: string; role: string }
interface Candidate { id: string; captured_at: string; subject_id: string; timepoint: string }

export default function StudyPage() {
  const { id } = useParams<{ id: string }>();
  const [d, setD] = useState<Data | null>(null);
  const [msg, setMsg] = useState("");
  const [cands, setCands] = useState<Candidate[] | null>(null);
  const [pick, setPick] = useState<string[]>([]);
  const [analysis, setAnalysis] = useState<Data | null>(null);
  const [now, setNow] = useState(0);
  const load = () => api<Data>(`/api/reliability/${id}`).then((data) => { setD(data); setNow(Date.now()); }).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useBreadcrumb(d ? [{ label: "Reliability", href: "/reliability" }, { label: d.study.name }] : null);
  if (!d) return <p className={msg ? "text-red-700" : "text-muted"}>{msg || "Loading…"}</p>;

  const mine = (itemId: string, round: 1 | 2) => d.ratings.find((r) => r.item_id === itemId && r.rater_email === d.me && r.round === round);
  const raters = [...new Set(d.ratings.map((r) => r.rater_email))];
  const canManage = d.role === "admin" || d.role === "surgeon";

  async function addPhotos() {
    setMsg("");
    try { const r = await api<{ added: number }>(`/api/reliability/${id}/items`, { method: "POST", json: { image_ids: pick } }); setMsg(`${r.added} photo(s) added.`); setPick([]); setCands(null); load(); }
    catch (e) { setMsg((e as Error).message); }
  }

  return (
    <div className="space-y-4">
      <PageHero title={d.study.name} subtitle={<>{MODULE_BY_ID[d.study.module]?.name} · {VIEW_LABELS[d.study.view]} · {d.items.length} photos · {raters.length} raters · repeat opens {d.study.min_gap_days} days after your first rating</>} />

      <section className="card space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="h2">Your ratings</h2>
          {canManage && <button className="btn-secondary" onClick={() => api<Candidate[]>(`/api/reliability/${id}/candidates`).then(setCands).catch((e) => setMsg(e.message))}><Plus className="size-4" aria-hidden /> Add photos</button>}
        </div>
        <p className="text-xs text-muted">Photos show as codes only. Rate each one in round 1; the repeat (round 2) opens after the gap, for intra-rater reliability.</p>
        {d.items.length === 0 ? <p className="text-sm text-muted">No photos in this study yet.</p> : (
          <div className="overflow-x-auto"><table className="data-table">
            <thead><tr><th>Photo</th><th>Round 1</th><th>Round 2 (repeat)</th></tr></thead>
            <tbody>{d.items.map((it) => {
              const r1 = mine(it.id, 1), r2 = mine(it.id, 2);
              const opens = r1 ? repeatAvailableFrom(r1.created_at, d.study.min_gap_days) : null;
              return (
                <tr key={it.id}><td className="font-mono font-semibold">{it.code}</td>
                  <td>{r1 ? <span className="text-emerald-800">Done {formatDate(r1.created_at)}</span> : <Link className="btn-primary !px-3.5 !py-1 !text-xs" href={`/reliability/${id}/rate/${it.id}?round=1`}>Rate</Link>}</td>
                  <td>{r2 ? <span className="text-emerald-800">Done {formatDate(r2.created_at)}</span> : !r1 ? <span className="text-muted">After round 1</span>
                    : opens && opens.getTime() > now ? <span className="text-muted">Opens {formatDate(opens.toISOString())}</span>
                    : <Link className="btn-secondary !px-3.5 !py-1 !text-xs" href={`/reliability/${id}/rate/${it.id}?round=2`}>Repeat</Link>}</td></tr>
              );
            })}</tbody>
          </table></div>
        )}
        {msg && <p className="text-xs text-ink">{msg}</p>}
      </section>

      {cands && (
        <section className="card space-y-2">
          <h2 className="h2">Add photos ({VIEW_LABELS[d.study.view]})</h2>
          {cands.length === 0 ? <p className="text-sm text-muted">No other photos of this module and view.</p> : (
            <>
              <div className="max-h-72 overflow-y-auto">{cands.map((c) => (
                <label key={c.id} className="flex items-center gap-2 border-t border-line py-1.5 text-sm first:border-0">
                  <input type="checkbox" checked={pick.includes(c.id)} onChange={(e) => setPick(e.target.checked ? [...pick, c.id] : pick.filter((x) => x !== c.id))} />
                  <span className="font-mono">{c.subject_id}</span> · {c.timepoint} · {formatDate(c.captured_at)}
                </label>))}</div>
              <div className="flex flex-wrap gap-2">
                <button className="btn-secondary" onClick={() => setPick(cands.map((c) => c.id))}>Select all</button>
                <button className="btn-primary" disabled={!pick.length} onClick={addPhotos}>Add {pick.length} photo(s)</button>
                <button className="btn-secondary" onClick={() => { setCands(null); setPick([]); }}>Cancel</button>
              </div>
              <p className="text-xs text-muted">Codes are given in random order, so raters cannot tell subject or timepoint from the code.</p>
            </>
          )}
        </section>
      )}

      <section className="card space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="h2">Analysis</h2>
          {!analysis && <button className="btn-secondary" onClick={() => api<Data>(`/api/reliability/${id}?analysis=1`).then(setAnalysis).catch((e) => setMsg(e.message))}><Eye className="size-4" aria-hidden /> Show results</button>}
        </div>
        {!analysis ? <p className="text-xs text-muted">Open the results only when every rater has finished, so nobody sees agreement figures while still rating.</p> : <Analysis data={analysis} />}
      </section>
    </div>
  );
}

function Analysis({ data }: { data: Data }) {
  const rows: RatingRow[] = useMemo(() => data.ratings.map((r) => ({ item_id: r.item_id, code: r.code ?? "", rater_email: r.rater_email, round: r.round, results: JSON.parse(r.results_json ?? "[]") as MeasurementResult[] })), [data]);
  const raters = [...new Set(rows.filter((r) => r.round === 1).map((r) => r.rater_email))];
  const [chosen, setChosen] = useState<string[]>(raters.slice(0, 2));
  const intraRaters = raters.filter((r) => rows.some((x) => x.rater_email === r && x.round === 2));
  const [intraR, setIntraR] = useState(intraRaters[0] ?? "");
  const inter = chosen.length >= 2 ? interRater(rows, chosen) : [];
  const intra = intraR ? intraRater(rows, intraR) : [];
  const short = (e: string) => e.split("@")[0];

  function exportCsv() {
    const parts: string[] = [];
    if (inter.length) parts.push(agreementCsv("inter", chosen.join(" | "), inter));
    if (intra.length) parts.push(agreementCsv("intra", `${intraR} round 1 | round 2`, intra).split("\n").slice(1).join("\n"));
    const raw = [["photo_code", "rater", "round", "measurement_id", "measurement", "value", "unit", "normalised_value", "normalised_by", "calibration"]];
    for (const r of rows) for (const m of r.results) raw.push([r.code, r.rater_email, String(r.round), m.id, m.name, m.value?.toString() ?? "", m.unit, m.normalised?.value.toString() ?? "", m.normalised?.by ?? "", m.calibration]);
    const blob = new Blob([parts.join("\n"), "\n\n", raw.map((l) => l.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `facemetrics-reliability-${data.study.id}.csv`; a.click();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <fieldset className="text-sm"><legend className="label">Inter-rater: raters (round 1)</legend>
          <div className="flex flex-wrap gap-3">{raters.map((r) => <label key={r} className="flex items-center gap-1.5"><input type="checkbox" checked={chosen.includes(r)} onChange={(e) => setChosen(e.target.checked ? [...chosen, r] : chosen.filter((x) => x !== r))} />{short(r)}</label>)}</div>
        </fieldset>
        <label className="text-sm"><span className="label">Intra-rater: rater</span>
          <select className="input w-auto" value={intraR} onChange={(e) => setIntraR(e.target.value)}><option value="">—</option>{intraRaters.map((r) => <option key={r} value={r}>{short(r)}</option>)}</select></label>
        <button className="btn-accent" onClick={exportCsv} disabled={!rows.length}><Download className="size-4" aria-hidden /> Export CSV</button>
      </div>
      <AgreementTable title={`Inter-rater reliability, ICC(2,1) absolute agreement${chosen.length > 2 ? ` (Bland–Altman: ${short(chosen[0])} − ${short(chosen[1])})` : ""}`} rows={inter} a={short(chosen[0] ?? "A")} b={short(chosen[1] ?? "B")} empty={chosen.length < 2 ? "Choose at least two raters." : "Needs at least two photos rated by every chosen rater."} />
      <AgreementTable title="Intra-rater reliability, ICC(3,1) consistency" rows={intra} a="Round 1" b="Round 2" empty={intraR ? "Needs at least two repeated photos." : "No rater has repeat ratings yet."} />
      <p className="text-xs text-muted">ICC bands follow Koo &amp; Li (2016): below 0.50 poor, 0.50–0.75 moderate, 0.75–0.90 good, above 0.90 excellent. Judge by the 95% confidence interval, not the point estimate alone. Distances use millimetres when the photo is calibrated, otherwise the normalised ratio.</p>
    </div>
  );
}

function AgreementTable({ title, rows, a, b, empty }: { title: string; rows: MeasureAgreement[]; a: string; b: string; empty: string }) {
  const usable = rows.filter((r) => r.icc || r.ba);
  const [open, setOpen] = useState<string | null>(null);
  const f = (x: number | undefined) => (x === undefined || !Number.isFinite(x) ? "—" : x.toFixed(3));
  const sel = usable.find((r) => r.id === open);
  return (
    <div className="space-y-2">
      <h3 className="font-semibold">{title}</h3>
      {!usable.length ? <p className="text-sm text-muted">{empty}</p> : (
        <>
          <div className="overflow-x-auto"><table className="data-table data-table-compact">
            <thead><tr><th>Measurement</th><th>n</th><th>ICC</th><th>95% CI</th><th>Band</th><th>Bias</th><th>Limits of agreement</th><th>Unit</th></tr></thead>
            <tbody>{usable.map((r) => (
              <tr key={r.id} aria-selected={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)} className="cursor-pointer">
                <td>{r.name}</td><td>{r.n}</td><td className="font-mono">{f(r.icc?.value)}</td>
                <td className="font-mono">{r.icc ? `${f(r.icc.lower)} to ${f(r.icc.upper)}` : "—"}</td><td>{r.icc ? iccBand(r.icc.lower) + " to " + iccBand(r.icc.upper) : "—"}</td>
                <td className="font-mono">{f(r.ba?.bias)}</td><td className="font-mono">{r.ba ? `${f(r.ba.lower)} to ${f(r.ba.upper)}` : "—"}</td><td className="text-xs">{r.unit}</td></tr>))}
            </tbody>
          </table></div>
          <p className="text-xs text-muted">Tap a row to see its Bland–Altman plot.</p>
          {sel?.ba && <BlandAltmanPlot ba={sel.ba} unit={sel.unit} labelA={a} labelB={b} />}
        </>
      )}
    </div>
  );
}
