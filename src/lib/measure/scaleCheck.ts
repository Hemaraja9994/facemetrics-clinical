import type { CalibrationStatus } from "../types";
import { IRIS_UNCERTAINTY_PCT } from "./scale";

/** Card/ruler vs iris disagreement above this percent is shown as a mismatch. */
export const SCALE_MISMATCH_PCT = 12;

export interface ScaleCheck {
  divergePct: number;
  mismatch: boolean;
  cardMmPerPx: number;
  irisMmPerPx: number;
}

/** Compare a recorded card/ruler/caliper scale with the iris estimate on the same photo. */
export function compareCardAndIris(cal: CalibrationStatus, irisMmPerPx: number | null | undefined): ScaleCheck | null {
  if (cal.kind !== "scale_reference" || !(irisMmPerPx && irisMmPerPx > 0) || !(cal.mmPerPx > 0)) return null;
  if (cal.method === "iris") return null;
  const divergePct = (Math.abs(cal.mmPerPx - irisMmPerPx) / ((cal.mmPerPx + irisMmPerPx) / 2)) * 100;
  return { divergePct, mismatch: divergePct > SCALE_MISMATCH_PCT, cardMmPerPx: cal.mmPerPx, irisMmPerPx };
}

/** Uncertainty used beside millimetre readings. Exact scales still carry a small placement error. */
export function scaleUncertaintyPct(cal: CalibrationStatus): number {
  if (cal.kind !== "scale_reference") return 0;
  if (cal.uncertaintyPct != null) return cal.uncertaintyPct;
  if (cal.estimated) return IRIS_UNCERTAINTY_PCT;
  return 2;
}

/** Half-width of the estimated error for one millimetre reading. */
export function mmErrorMargin(valueMm: number, uncertaintyPct: number): number {
  return Math.abs(valueMm) * (uncertaintyPct / 100);
}

export function formatMmWithMargin(valueMm: number, uncertaintyPct: number, estimated = false): string {
  const m = mmErrorMargin(valueMm, uncertaintyPct);
  const prefix = estimated ? "≈ " : "";
  return `${prefix}${valueMm.toFixed(1)} ± ${m.toFixed(1)} mm`;
}
