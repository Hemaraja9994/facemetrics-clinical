import type {
  CalibrationStatus, CustomDistance, Landmark, MeasurementKind, MeasurementResult, PatientSide, Point, ViewId,
} from "../types";
import { dist } from "./geometry";

/** Bump when any formula or convention changes. Stored with every result. */
export const PROTOCOL_VERSION = "fm-protocol-1.0.0";

/** Landmarks below this confidence are flagged for clinician review. */
export const LOW_CONFIDENCE = 0.6;

export type PointMap = Record<string, Point & { confidence?: number }>;

export interface MeasureContext {
  view: ViewId;
  pts: PointMap;
}

export interface MeasurementDef {
  id: string;
  name: string;
  kind: MeasurementKind;
  views: ViewId[];
  side: PatientSide | "bilateral";
  endpoints: string[] | ((view: ViewId) => string[]);
  formula: string;
  /**
   * For kind "distance" and "offset": return pixels; the engine converts to mm
   * ONLY when calibrated, otherwise suppresses mm and reports a normalised value.
   * For "angle" return degrees; for "ratio"/"index" return a unitless number;
   * for "%" kinds use unit "%".
   */
  compute: (p: PointMap, view: ViewId) => number;
  unit?: "deg" | "ratio" | "%";
  /** Normaliser for uncalibrated distances: [landmarkA, landmarkB, label] */
  normaliser?: [string, string, string];
  /** Extra flags always attached (e.g. pose-dependent) */
  staticFlags?: string[];
  note?: string;
}

export function landmarksToPointMap(lms: Landmark[]): PointMap {
  return Object.fromEntries(lms.map((l) => [l.id, { x: l.x, y: l.y, z: l.z, confidence: l.confidence }]));
}

export function evaluate(
  defs: MeasurementDef[],
  ctx: MeasureContext,
  calibration: CalibrationStatus,
): MeasurementResult[] {
  const out: MeasurementResult[] = [];
  for (const d of defs) {
    if (!d.views.includes(ctx.view)) continue;
    const endpoints = typeof d.endpoints === "function" ? d.endpoints(ctx.view) : d.endpoints;
    const missing = endpoints.filter((e) => !ctx.pts[e]);
    // A hairline placed by the clinician (confidence 1) is no longer the mesh guess.
    const flags: string[] = (d.staticFlags ?? []).filter((f) => !(f === TRICHION_FLAG && (ctx.pts.tr?.confidence ?? 0) >= 1));
    const base = {
      id: d.id, name: d.name, kind: d.kind, view: ctx.view, side: d.side, endpoints,
      formula: d.formula, calibration: calibration.kind, protocolVersion: PROTOCOL_VERSION,
    } as const;

    if (missing.length) {
      out.push({ ...base, value: null, unit: unitFor(d), confidence: 0, flags: [...flags, ...missing.map((m) => `missing_landmark:${m}`)] });
      continue;
    }
    const confs = endpoints.map((e) => ctx.pts[e].confidence ?? 1);
    const confidence = Math.min(...confs);
    endpoints.forEach((e, i) => { if (confs[i] < LOW_CONFIDENCE) flags.push(`low_confidence_landmark:${e}`); });

    let raw: number;
    try { raw = d.compute(ctx.pts, ctx.view); } catch { raw = NaN; }
    if (!Number.isFinite(raw)) {
      out.push({ ...base, value: null, unit: unitFor(d), confidence, flags: [...flags, "not_computable"] });
      continue;
    }

    if (d.kind === "distance" || d.kind === "offset") {
      let normalised: MeasurementResult["normalised"] = null;
      if (d.normaliser) {
        const [a, b, label] = d.normaliser;
        if (ctx.pts[a] && ctx.pts[b]) {
          const n = dist(ctx.pts[a], ctx.pts[b]);
          if (n > 0) normalised = { value: raw / n, by: label };
        }
      }
      if (calibration.kind === "scale_reference") {
        out.push({ ...base, value: raw * calibration.mmPerPx, unit: "mm", normalised, confidence, flags: calibration.estimated ? [...flags, "estimated_scale"] : flags });
      } else {
        // Core rule: never report millimetres from an uncalibrated photograph.
        out.push({ ...base, value: null, unit: "mm", normalised, confidence, flags: [...flags, "uncalibrated_mm_suppressed"] });
      }
      continue;
    }
    out.push({ ...base, value: raw, unit: unitFor(d), confidence, flags });
  }
  return out;
}

export const TRICHION_FLAG = "trichion_is_mesh_surrogate_place_hairline_manually";

/** The clinician's own two-point distances (measuring tool), in mm when the photo has a scale. */
export function evaluateCustom(items: CustomDistance[], view: ViewId, calibration: CalibrationStatus): MeasurementResult[] {
  return items.map((c, i) => {
    const px = dist(c.p1, c.p2);
    const flags = ["clinician_measured"];
    let value: number | null = null;
    if (calibration.kind === "scale_reference") {
      value = px * calibration.mmPerPx;
      if (calibration.estimated) flags.push("estimated_scale");
    } else flags.push("uncalibrated_mm_suppressed");
    return {
      id: `custom_${i + 1}`, name: c.label.trim() || `Distance ${i + 1}`, kind: "distance" as const, view, side: "bilateral" as const,
      endpoints: [], formula: "Two points placed by the clinician (measuring tool)", value, unit: "mm" as const,
      normalised: null, calibration: calibration.kind, confidence: 1, flags, protocolVersion: PROTOCOL_VERSION,
      points: [{ x: c.p1.x, y: c.p1.y }, { x: c.p2.x, y: c.p2.y }],
    };
  });
}

/** Pull the measuring-tool distances back out of saved results. */
export function customFromResults(results: MeasurementResult[]): CustomDistance[] {
  return results.filter((r) => r.id.startsWith("custom_") && r.points).map((r) => ({ label: r.name, p1: r.points![0], p2: r.points![1] }));
}

function unitFor(d: MeasurementDef): MeasurementResult["unit"] {
  if (d.kind === "distance" || d.kind === "offset") return "mm";
  if (d.kind === "angle") return "deg";
  return d.unit ?? "ratio";
}

/** Build a calibration from two pixel points on a ruler and the known distance between them. */
export function scaleCalibration(p1: Point, p2: Point, knownMm: number, note?: string): CalibrationStatus {
  const px = dist(p1, p2);
  if (!(px > 0) || !(knownMm > 0)) throw new Error("Invalid calibration input");
  return { kind: "scale_reference", p1, p2, knownMm, mmPerPx: knownMm / px, note };
}
