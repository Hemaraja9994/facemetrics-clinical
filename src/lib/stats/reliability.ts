/**
 * Reliability statistics for repeated landmark-based measurements.
 *
 * ICC forms follow Shrout & Fleiss (1979) and McGraw & Wong (1996), as reported by
 * Koo & Li (2016): single measures, two-way models.
 *   ICC(2,1) – two-way random effects, absolute agreement (inter-rater).
 *   ICC(3,1) – two-way mixed effects, consistency (intra-rater, test–retest by one rater).
 * 95% confidence intervals use the F-distribution formulas of McGraw & Wong (1996).
 * Bland–Altman (1986): bias = mean difference, limits of agreement = bias ± 1.96 SD.
 */

export interface AnovaTable { n: number; k: number; msr: number; msc: number; mse: number }
export interface IccResult { value: number; lower: number; upper: number; n: number; k: number; anova: AnovaTable }
export interface BlandAltman {
  n: number; bias: number; sd: number; lower: number; upper: number;
  biasCi: [number, number]; points: { mean: number; diff: number }[];
}

/** Two-way ANOVA mean squares for an n × k table (rows = subjects/photos, columns = raters or rounds). */
export function anova(rows: number[][]): AnovaTable {
  const n = rows.length;
  const k = rows[0]?.length ?? 0;
  if (n < 2 || k < 2 || rows.some((r) => r.length !== k || r.some((v) => !Number.isFinite(v)))) throw new Error("Need at least 2 complete rows and 2 columns");
  const grand = rows.flat().reduce((a, b) => a + b, 0) / (n * k);
  const rowMeans = rows.map((r) => r.reduce((a, b) => a + b, 0) / k);
  const colMeans = Array.from({ length: k }, (_, j) => rows.reduce((a, r) => a + r[j], 0) / n);
  let ssr = 0, ssc = 0, sst = 0;
  for (const m of rowMeans) ssr += k * (m - grand) ** 2;
  for (const m of colMeans) ssc += n * (m - grand) ** 2;
  for (const r of rows) for (const v of r) sst += (v - grand) ** 2;
  const sse = Math.max(0, sst - ssr - ssc);
  return { n, k, msr: ssr / (n - 1), msc: ssc / (k - 1), mse: sse / ((n - 1) * (k - 1)) };
}

/** ICC(2,1): two-way random effects, absolute agreement, single rater. */
export function icc21(rows: number[][], alpha = 0.05): IccResult {
  const t = anova(rows);
  const { n, k, msr, msc, mse } = t;
  const denom = msr + (k - 1) * mse + (k * (msc - mse)) / n;
  const value = denom === 0 ? NaN : (msr - mse) / denom;
  // McGraw & Wong (1996), case 2A
  const a = (k * value) / (n * (1 - value));
  const b = 1 + (k * value * (n - 1)) / (n * (1 - value));
  const v = (a * msc + b * mse) ** 2 / ((a * msc) ** 2 / (k - 1) + (b * mse) ** 2 / ((n - 1) * (k - 1)));
  const fl = fQuantile(1 - alpha / 2, n - 1, v);
  const fu = fQuantile(1 - alpha / 2, v, n - 1);
  const lower = (n * (msr - fl * mse)) / (fl * (k * msc + (k * n - k - n) * mse) + n * msr);
  const upper = (n * (fu * msr - mse)) / (k * msc + (k * n - k - n) * mse + n * fu * msr);
  return { value, lower: clampIcc(lower), upper: clampIcc(upper), n, k, anova: t };
}

/** ICC(3,1): two-way mixed effects, consistency, single rater. */
export function icc31(rows: number[][], alpha = 0.05): IccResult {
  const t = anova(rows);
  const { n, k, msr, mse } = t;
  const value = mse === 0 && msr === 0 ? NaN : (msr - mse) / (msr + (k - 1) * mse);
  const f0 = msr / mse;
  const df1 = n - 1, df2 = (n - 1) * (k - 1);
  const fl = f0 / fQuantile(1 - alpha / 2, df1, df2);
  const fu = f0 * fQuantile(1 - alpha / 2, df2, df1);
  return { value, lower: clampIcc((fl - 1) / (fl + k - 1)), upper: clampIcc((fu - 1) / (fu + k - 1)), n, k, anova: t };
}

const clampIcc = (x: number) => (Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : NaN);

/** Koo & Li (2016) wording for an ICC estimate. */
export function iccBand(v: number): string {
  if (!Number.isFinite(v)) return "—";
  if (v < 0.5) return "poor";
  if (v < 0.75) return "moderate";
  if (v < 0.9) return "good";
  return "excellent";
}

/** Bland–Altman agreement between paired measurements a and b (difference = a − b). */
export function blandAltman(a: number[], b: number[]): BlandAltman {
  if (a.length !== b.length || a.length < 2) throw new Error("Need at least 2 pairs");
  const points = a.map((x, i) => ({ mean: (x + b[i]) / 2, diff: x - b[i] }));
  const n = points.length;
  const bias = points.reduce((s, p) => s + p.diff, 0) / n;
  const sd = Math.sqrt(points.reduce((s, p) => s + (p.diff - bias) ** 2, 0) / (n - 1));
  const se = sd / Math.sqrt(n);
  const t = tQuantile(0.975, n - 1);
  return { n, bias, sd, lower: bias - 1.96 * sd, upper: bias + 1.96 * sd, biasCi: [bias - t * se, bias + t * se], points };
}

/* ---------- distributions ---------- */

function logGamma(x: number): number {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x;
  const tmp = x + 5.5 - (x + 0.5) * Math.log(x + 5.5);
  let ser = 1.000000000190015;
  for (const ci of c) ser += ci / ++y;
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

function betaCf(a: number, b: number, x: number): number {
  const FPMIN = 1e-300;
  let c = 1, d = 1 - ((a + b) * x) / (a + 1);
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 300; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((a + m2 - 1) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d; h *= d * c;
    aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + m2 + 1));
    d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 3e-14) break;
  }
  return h;
}

/** Regularised incomplete beta I_x(a, b). */
export function incBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? (bt * betaCf(a, b, x)) / a : 1 - (bt * betaCf(b, a, 1 - x)) / b;
}

/** Cumulative F distribution. */
export function fCdf(f: number, d1: number, d2: number): number {
  if (f <= 0) return 0;
  return incBeta((d1 * f) / (d1 * f + d2), d1 / 2, d2 / 2);
}

/** Quantile of the F distribution (bisection on the CDF). */
export function fQuantile(p: number, d1: number, d2: number): number {
  if (!(d1 > 0 && d2 > 0) || !Number.isFinite(d1) || !Number.isFinite(d2)) return NaN;
  let lo = 0, hi = 1;
  while (fCdf(hi, d1, d2) < p && hi < 1e12) hi *= 2;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (fCdf(mid, d1, d2) < p) lo = mid; else hi = mid;
    if (hi - lo < 1e-12 * Math.max(1, hi)) break;
  }
  return (lo + hi) / 2;
}

/** Quantile of Student's t (two-sided use: tQuantile(0.975, df)). */
export function tQuantile(p: number, df: number): number {
  // t² with df follows F(1, df)
  const f = fQuantile(2 * p - 1, 1, df);
  return Math.sqrt(f) * (p >= 0.5 ? 1 : -1);
}
