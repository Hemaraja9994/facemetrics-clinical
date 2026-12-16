"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { imageUrl, api } from "@/lib/client/api";
import { SYMMETRY_BANDS, SYMMETRY_REGIONS, symmetryColor, type SymmetrySession } from "@/lib/progress/symmetry";
import { timepointLabel, timepointShort } from "@/lib/progress/journey";
import { formatDate } from "@/lib/dates";

const darkText = (v: number) => v >= 10;
const fmt = (v: number | null) => (v === null ? "—" : v < 10 ? v.toFixed(1) : v.toFixed(0));

/**
 * Symmetry map: for each follow-up's frontal photo, how far each right-side landmark, mirrored across the
 * facial midline, lands from its left-side partner (% of intercanthal width). A region-by-visit grid on top,
 * and the photos with the mirrored points drawn on them underneath. One violet scale, darker = less symmetric.
 */
export default function SymmetryMap({ subjectId }: { subjectId: string }) {
  const [rows, setRows] = useState<SymmetrySession[] | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { api<{ sessions: SymmetrySession[] }>(`/api/subjects/${subjectId}/symmetry`).then((d) => setRows(d.sessions)).catch((e) => setErr(e.message)); }, [subjectId]);

  return (
    <section className="card" aria-labelledby="sym-h">
      <h2 id="sym-h" className="h2">Symmetry map</h2>
      <p className="mt-0.5 text-xs text-muted">Distance between each left landmark and its mirrored right partner on the frontal photo, as % of the distance between the inner eye corners. Lower is more symmetric; no face is perfectly symmetric.</p>
      {err && <p className="mt-2 text-sm text-red-700">{err}</p>}
      {!rows ? <p className="mt-3 text-sm text-muted">{err ? "" : "Loading…"}</p> : rows.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-[#f6f3fd] p-3 text-sm text-ink">No frontal photo with landmarks yet. Capture the frontal view in a session and the map appears here.</p>
      ) : (
        <>
          <div className="mt-3 overflow-x-auto">
            <table className="sym-grid">
              <thead>
                <tr><th scope="col">Region</th>{rows.map((r) => <th key={r.session_id} scope="col"><Link href={`/sessions/${r.session_id}`} className="link" title={`${timepointLabel(r.timepoint)}, ${formatDate(r.date)}`}>{timepointShort(r.timepoint)}</Link></th>)}</tr>
              </thead>
              <tbody>
                {SYMMETRY_REGIONS.map((reg) => (
                  <tr key={reg.id}>
                    <th scope="row">{reg.label}</th>
                    {rows.map((r) => {
                      const v = r.result.regions.find((x) => x.id === reg.id)?.value ?? null;
                      return (
                        <td key={r.session_id}>
                          <span className="sym-cell" style={v === null ? undefined : { background: symmetryColor(v), color: darkText(v) ? "#fff" : "#1b1530" }}
                            title={v === null ? `${reg.label}: not measured` : `${reg.label}, ${timepointLabel(r.timepoint)}: ${v.toFixed(1)}%`}>{fmt(v)}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
                <tr className="sym-total">
                  <th scope="row">Whole face</th>
                  {rows.map((r) => <td key={r.session_id}><span className="sym-cell is-total">{fmt(r.result.overall)}</span></td>)}
                </tr>
              </tbody>
            </table>
          </div>
          <SymLegend />
          <ul className="sym-panels" aria-label="Frontal photos with mirrored landmarks">
            {rows.map((r) => <SymPanel key={r.session_id} r={r} />)}
          </ul>
          <p className="mt-2 text-[11px] text-muted">Filled dot: left landmark. Ring: right landmark mirrored across the midline (dashed). The line between them is the asymmetry. {rows.some((r) => !r.checked) && "Panels marked “automatic” use landmarks the clinician has not checked yet."}</p>
        </>
      )}
    </section>
  );
}

function SymLegend() {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted" aria-label="Colour scale">
      <span className="font-semibold text-ink">Asymmetry</span>
      {SYMMETRY_BANDS.map((b) => <span key={b.label} className="inline-flex items-center gap-1"><span className="inline-block size-3 rounded-[3px] border border-[#d9d1f3]" style={{ background: b.color }} aria-hidden />{b.label}</span>)}
    </div>
  );
}

function SymPanel({ r }: { r: SymmetrySession }) {
  const ps = r.result.points.flatMap((p) => [p.left, p.mirrored, p.right]);
  const xs = ps.map((p) => p.x), ys = ps.map((p) => p.y);
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = Math.max(x1 - x0, y1 - y0) * 0.14;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad * 1.6); x1 = Math.min(r.width, x1 + pad); y1 = Math.min(r.height, y1 + pad);
  // Square crop round the face so every panel has the same shape.
  const side = Math.max(x1 - x0, y1 - y0);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const vb = { x: cx - side / 2, y: cy - side / 2, w: side, h: side };
  const dot = side * 0.014;
  const { a, b } = r.result.midline;
  return (
    <li className="sym-panel">
      <Link href={`/sessions/${r.session_id}`} className="block">
        <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} className="sym-photo" role="img" aria-label={`Frontal photo, ${timepointLabel(r.timepoint)}, whole-face asymmetry ${fmt(r.result.overall)}%`}>
          <image href={imageUrl(r.image_id)} x={0} y={0} width={r.width} height={r.height} preserveAspectRatio="none" opacity={0.92} />
          <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill="#1b1530" opacity={0.18} />
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#fff" strokeWidth={dot * 0.45} strokeDasharray={`${dot * 1.6} ${dot * 1.2}`} opacity={0.9} />
          {r.result.points.map((p) => {
            const c = symmetryColor(p.value);
            return (
              <g key={p.pair}>
                <title>{`${p.pair}: ${p.value.toFixed(1)}%`}</title>
                <line x1={p.left.x} y1={p.left.y} x2={p.mirrored.x} y2={p.mirrored.y} stroke="#fff" strokeWidth={dot * 0.9} strokeLinecap="round" />
                <line x1={p.left.x} y1={p.left.y} x2={p.mirrored.x} y2={p.mirrored.y} stroke={c} strokeWidth={dot * 0.5} strokeLinecap="round" />
                <circle cx={p.mirrored.x} cy={p.mirrored.y} r={dot} fill="none" stroke="#fff" strokeWidth={dot * 0.75} />
                <circle cx={p.mirrored.x} cy={p.mirrored.y} r={dot} fill="none" stroke={c} strokeWidth={dot * 0.4} />
                <circle cx={p.left.x} cy={p.left.y} r={dot} fill={c} stroke="#fff" strokeWidth={dot * 0.4} />
              </g>
            );
          })}
        </svg>
      </Link>
      <div className="mt-1.5 flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold text-ink">{timepointLabel(r.timepoint)}</span>
        <span className="text-muted">{fmt(r.result.overall)}% · {r.checked ? "checked" : "automatic"}</span>
      </div>
    </li>
  );
}
