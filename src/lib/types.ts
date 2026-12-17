/**
 * Core data model for FaceMetrics Clinical.
 * Follows the "Global image acquisition & data schema" of the
 * Facial Surgical Measurement Guide (reference/sources/measurement-guide.v1.txt).
 *
 * Rule: landmarks are stored as coordinates; every measurement is derived
 * from those coordinates and carries its calibration status.
 */

export type ViewId =
  | "frontal"
  | "frontal_smile"
  | "right_lateral"
  | "left_lateral"
  | "right_oblique"
  | "left_oblique"
  | "basal"
  // Henderson 2005 procedure-specific views (documentation photographs, no automatic measurements)
  | "right_lateral_smile"
  | "posterior"
  | "frontal_pucker"
  | "nose_wrinkle"
  | "eyes_closed"
  | "eyes_closed_tight"
  | "eyes_upgaze"
  | "eyes_squint"
  | "brow_raised"
  | "brow_frown";

/** Patient side, always from the PATIENT's perspective (not the viewer's). */
export type PatientSide = "R" | "L" | "midline";

export type ModuleId =
  | "rhinoplasty"
  | "blepharoplasty_brow"
  | "face_neck_lift"
  | "otoplasty"
  | "lip";

/** Pixel coordinates in the stored image (origin top-left). z is relative depth (unitless) when available. */
export interface Point {
  x: number;
  y: number;
  z?: number;
}

export type LandmarkSource = "auto" | "clinician" | "auto_corrected";

export interface Landmark extends Point {
  id: string; // e.g. "prn", "en_R"
  name: string;
  abbreviation: string;
  side: PatientSide;
  view: ViewId;
  /** 0..1 heuristic confidence (see confidence.ts). Clinician-placed points are 1. */
  confidence: number;
  visibility: "visible" | "occluded" | "uncertain";
  source: LandmarkSource;
  modelVersion: string; // e.g. "mediapipe-face-landmarker-float16-v1" or "manual"
  mappingVersion: string; // version of the mesh-index → clinical landmark map
}

export type CalibrationMethod = "manual" | "card" | "caliper" | "iris" | "transfer";

export type CalibrationStatus =
  | { kind: "none" }
  | {
      kind: "scale_reference";
      /** Two pixel points on a ruler/sticker in the facial plane, and their real distance */
      p1: Point;
      p2: Point;
      knownMm: number;
      mmPerPx: number;
      note?: string;
      /**
       * How the scale was set. card: printed card found automatically. manual: two clicked
       * points on a ruler. caliper: one landmark pair measured on the patient with a caliper.
       * iris: estimated from the iris diameter (about 11.7 mm). transfer: carried over from
       * another photo of the same session through a shared landmark pair.
       */
      method?: CalibrationMethod;
      /** True when the scale is an estimate (iris, transfer); mm are then shown as estimated. */
      estimated?: boolean;
      /** Rough uncertainty of the scale itself, in percent (e.g. 8 for the iris estimate). */
      uncertaintyPct?: number;
      /** For the card: how far its two edges disagree, in percent (above 5% the card was tilted). */
      tiltPct?: number;
      /** For the card: the three marker centres, for display. */
      markers?: Point[];
    };

export type MeasurementKind = "angle" | "ratio" | "distance" | "index" | "offset";

export interface MeasurementResult {
  id: string;
  name: string;
  kind: MeasurementKind;
  view: ViewId;
  side: PatientSide | "bilateral";
  endpoints: string[]; // landmark IDs
  formula: string; // human-readable
  /** Value in `unit`. null when it cannot be computed (missing points, or mm without calibration). */
  value: number | null;
  unit: "deg" | "ratio" | "mm" | "px" | "%";
  /** Same distance as fraction of the normaliser (when kind = distance and uncalibrated) */
  normalised?: { value: number; by: string } | null;
  calibration: CalibrationStatus["kind"];
  confidence: number; // min confidence of endpoints
  flags: string[]; // e.g. "low_confidence_landmark:prn", "uncalibrated_mm_suppressed"
  protocolVersion: string;
  reference?: ReferenceComparison | null;
  /** Clinician's own two-point distance (measuring tool): the two pixel points. */
  points?: [Point, Point];
}

/** A clinician-drawn distance on the photo (measuring tool), before it is evaluated. */
export interface CustomDistance {
  label: string;
  p1: Point;
  p2: Point;
}

export interface ReferenceRange {
  measurementId: string;
  population: string; // e.g. "Central India (Nagpur), adults"
  sex: "M" | "F" | "all";
  mean?: number;
  sd?: number;
  unit: MeasurementResult["unit"];
  method: string; // e.g. "2D photogrammetry"
  n?: number;
  source: { citation: string; doi: string };
  verified: "abstract" | "full_text" | "clinician_entered" | "textbook";
  /** Published range (e.g. 90–95°) when the source gives a range, not a mean. Either end may be open. */
  low?: number;
  high?: number;
  /** Short label naming the book, chapter and page, shown beside the value. */
  book?: string;
  /** "norm" = measured in a population; "ideal" = an aesthetic target from a surgical text. */
  kind?: "norm" | "ideal";
}

export interface ReferenceComparison {
  range: ReferenceRange;
  /** z-score vs reference (descriptive only – never a diagnosis) */
  z: number | null;
}

export interface QualityCheck {
  id: string;
  label: string;
  passed: boolean;
  value?: number;
  target?: string;
  /** Instruction for the operator, e.g. "Raise chin slightly" */
  hint?: string;
  severity: "required" | "advisory";
}

export interface QualityReport {
  view: ViewId;
  checks: QualityCheck[];
  passed: boolean; // all required checks passed
  score: number; // 0..100
  pose?: { yaw: number; pitch: number; roll: number };
  evaluatedAt: string;
  version: string;
}

export interface AuditEntry {
  at: string;
  actor: string;
  action: string;
  entityType: string;
  entityId: string;
  detail?: Record<string, unknown>;
}
