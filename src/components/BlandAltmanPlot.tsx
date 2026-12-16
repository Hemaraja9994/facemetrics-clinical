import type { BlandAltman } from "@/lib/stats/reliability";

/** Bland–Altman plot: difference against mean, with the bias and 95% limits of agreement drawn and labelled. */
export default function BlandAltmanPlot({ ba, unit, labelA, labelB }: { ba: BlandAltman; unit: string; labelA: string; labelB: string }) {
  const W = 560, H = 300, L = 64, R = 96, T = 16, B = 44;
  const xs = ba.points.map((p) => p.mean), ys = ba.points.map((p) => p.diff);
  const pad = (lo: number, hi: number) => { const s = hi - lo || Math.abs(hi) || 1; return [lo - s * 0.08, hi + s * 0.08]; };
  const [x0, x1] = pad(Math.min(...xs), Math.max(...xs));
  const [y0, y1] = pad(Math.min(...ys, ba.lower, 0), Math.max(...ys, ba.upper, 0));
  const sx = (v: number) => L + ((v - x0) / (x1 - x0)) * (W - L - R);
  const sy = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const fmt = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2));
  const ticks = (a: number, b: number) => Array.from({ length: 5 }, (_, i) => a + ((b - a) * i) / 4);
  const line = (v: number, label: string, dashed: boolean) => (
    <g>
      <line x1={L} x2={W - R} y1={sy(v)} y2={sy(v)} stroke="#5b30d9" strokeWidth={2} strokeDasharray={dashed ? "6 5" : undefined} />
      <text x={W - R + 6} y={sy(v) + 4} fontSize={11} fill="#2a2440">{label} {fmt(v)}</text>
    </g>
  );
  return (
    <figure className="space-y-1">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[640px]" role="img" aria-label={`Bland–Altman plot: bias ${fmt(ba.bias)} ${unit}, limits ${fmt(ba.lower)} to ${fmt(ba.upper)}`}>
        {ticks(y0, y1).map((t, i) => <g key={`y${i}`}><line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} stroke="#ece8f6" /><text x={L - 6} y={sy(t) + 4} fontSize={10} textAnchor="end" fill="#6b6585">{fmt(t)}</text></g>)}
        {ticks(x0, x1).map((t, i) => <text key={`x${i}`} x={sx(t)} y={H - B + 16} fontSize={10} textAnchor="middle" fill="#6b6585">{fmt(t)}</text>)}
        <line x1={L} x2={W - R} y1={sy(0)} y2={sy(0)} stroke="#b9b3cc" strokeWidth={1} />
        {line(ba.upper, "+1.96 SD", true)}
        {line(ba.bias, "Bias", false)}
        {line(ba.lower, "−1.96 SD", true)}
        {ba.points.map((p, i) => (
          <circle key={i} cx={sx(p.mean)} cy={sy(p.diff)} r={5} fill="#f26a1b" stroke="#fff" strokeWidth={2}>
            <title>Mean {fmt(p.mean)}, difference {fmt(p.diff)} {unit}</title>
          </circle>
        ))}
        <text x={(L + W - R) / 2} y={H - 6} fontSize={11} textAnchor="middle" fill="#2a2440">Mean of {labelA} and {labelB} ({unit})</text>
        <text x={14} y={(T + H - B) / 2} fontSize={11} textAnchor="middle" fill="#2a2440" transform={`rotate(-90 14 ${(T + H - B) / 2})`}>{labelA} − {labelB}</text>
      </svg>
      <figcaption className="text-xs text-muted">n = {ba.n}. Bias {fmt(ba.bias)} (95% CI {fmt(ba.biasCi[0])} to {fmt(ba.biasCi[1])}); limits of agreement {fmt(ba.lower)} to {fmt(ba.upper)} {unit}.</figcaption>
    </figure>
  );
}
