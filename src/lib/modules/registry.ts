import type { ModuleId, ViewId } from "../types";
import type { MeasurementDef } from "../measure/engine";
import { RHINOPLASTY_MEASUREMENTS, RHINOPLASTY_PLANNED } from "./rhinoplasty";
import { angleAt, asymmetryPct, dist } from "../measure/geometry";

export interface ModuleDef {
  id: ModuleId;
  name: string;
  status: "active" | "preview" | "planned";
  views: ViewId[];
  measurements: MeasurementDef[];
  planned: string[];
  /** Surgeon-entered findings captured as structured fields */
  findings: { key: string; label: string; type: "text" | "select" | "boolean"; options?: string[] }[];
  cautions: string[];
}

const F: ViewId[] = ["frontal"];

export const MODULES: ModuleDef[] = [
  {
    id: "rhinoplasty", name: "Rhinoplasty", status: "active",
    views: ["frontal", "frontal_smile", "right_lateral", "left_lateral", "right_oblique", "left_oblique", "basal"],
    measurements: RHINOPLASTY_MEASUREMENTS, planned: RHINOPLASTY_PLANNED,
    findings: [
      { key: "previous_surgery", label: "Previous nasal surgery", type: "text" },
      { key: "trauma", label: "History of nasal trauma", type: "text" },
      { key: "septal_deviation_clinical", label: "Septal deviation (clinical exam)", type: "select", options: ["none", "mild", "moderate", "severe"] },
      { key: "airway_complaint", label: "Nasal airway complaint", type: "boolean" },
      { key: "postop_erythema", label: "Erythema (post-op)", type: "select", options: ["none", "mild", "moderate", "marked"] },
      { key: "postop_wound", label: "Wound / crusting / separation (post-op)", type: "text" },
    ],
    cautions: ["Objective observations only – no diagnosis.", "Profile angles depend on natural head position; check pose before comparing visits."],
  },
  {
    id: "blepharoplasty_brow", name: "Blepharoplasty & brow lift", status: "preview", views: F,
    measurements: [
      { id: "pfw_R", name: "Palpebral fissure width R", kind: "distance", views: F, side: "R", endpoints: ["en_R", "ex_R"], formula: "En–Ex", compute: (p) => dist(p.en_R, p.ex_R), normaliser: ["en_R", "en_L", "intercanthal distance"] },
      { id: "pfw_L", name: "Palpebral fissure width L", kind: "distance", views: F, side: "L", endpoints: ["en_L", "ex_L"], formula: "En–Ex", compute: (p) => dist(p.en_L, p.ex_L), normaliser: ["en_R", "en_L", "intercanthal distance"] },
      { id: "pfh_R", name: "Palpebral fissure height R", kind: "distance", views: F, side: "R", endpoints: ["ulm_R", "llm_R"], formula: "ULM–LLM at pupil axis", compute: (p) => dist(p.ulm_R, p.llm_R), normaliser: ["en_R", "en_L", "intercanthal distance"] },
      { id: "pfh_L", name: "Palpebral fissure height L", kind: "distance", views: F, side: "L", endpoints: ["ulm_L", "llm_L"], formula: "ULM–LLM at pupil axis", compute: (p) => dist(p.ulm_L, p.llm_L), normaliser: ["en_R", "en_L", "intercanthal distance"] },
      { id: "mrd1_R", name: "MRD1 R (iris-centre surrogate)", kind: "distance", views: F, side: "R", endpoints: ["pupil_R", "ulm_R"], formula: "pupil centre → ULM", compute: (p) => dist(p.pupil_R, p.ulm_R), normaliser: ["en_R", "en_L", "intercanthal distance"], staticFlags: ["corneal_reflex_protocol_required"] },
      { id: "mrd1_L", name: "MRD1 L (iris-centre surrogate)", kind: "distance", views: F, side: "L", endpoints: ["pupil_L", "ulm_L"], formula: "pupil centre → ULM", compute: (p) => dist(p.pupil_L, p.ulm_L), normaliser: ["en_R", "en_L", "intercanthal distance"], staticFlags: ["corneal_reflex_protocol_required"] },
      { id: "brow_asym", name: "Central brow height asymmetry", kind: "index", unit: "%", views: F, side: "bilateral", endpoints: ["brc_R", "brc_L", "pupil_R", "pupil_L"], formula: "|h R − h L| / mean × 100 (brow–pupil)", compute: (p) => asymmetryPct(dist(p.brc_R, p.pupil_R), dist(p.brc_L, p.pupil_L)) },
      { id: "canthal_tilt_R", name: "Canthal tilt R", kind: "angle", views: F, side: "R", endpoints: ["en_R", "ex_R", "en_L"], formula: "∠ between En–Ex and intercanthal line", compute: (p) => 180 - angleAt(p.ex_R, p.en_R, p.en_L) },
    ],
    planned: ["Upper lid crease height", "Scleral show", "Brow contour curves", "Levator excursion (controlled capture)"],
    findings: [
      { key: "levator_function", label: "Levator function (clinical)", type: "text" },
      { key: "snap_back", label: "Snap-back test", type: "select", options: ["normal", "slow", "absent"] },
      { key: "distraction", label: "Distraction test", type: "text" },
      { key: "bell_phenomenon", label: "Bell phenomenon", type: "boolean" },
      { key: "dry_eye", label: "Dry-eye symptoms", type: "boolean" },
    ],
    cautions: ["True ptosis cannot be diagnosed from photography alone.", "Wording: “Photographic appearance consistent with possible upper eyelid ptosis – clinical confirmation required.”"],
  },
  { id: "face_neck_lift", name: "Face & neck lift", status: "planned", views: ["frontal", "right_oblique", "left_oblique", "right_lateral", "left_lateral"], measurements: [],
    planned: ["Lower facial height Sn–Me", "Jawline / jowl contour", "Cervicomental angle (profile)", "Longitudinal displacement after registration"],
    findings: [{ key: "facial_nerve", label: "Facial nerve function (pre-op)", type: "text" }],
    cautions: ["Do not calculate a “lift amount” from unregistered before/after images."] },
  { id: "otoplasty", name: "Otoplasty", status: "planned", views: ["frontal", "right_oblique", "left_oblique", "right_lateral", "left_lateral"], measurements: [],
    planned: ["Auricular height Sa–Lob", "Auricular width", "Helix-to-head distance at three levels", "Bilateral difference"],
    findings: [], cautions: ["Do not hard-code a universal ear projection or angle."] },
  { id: "lip", name: "Lip augmentation / reduction", status: "planned", views: ["frontal", "right_lateral", "left_lateral"], measurements: [],
    planned: ["Lip width Ch–Ch", "Upper/lower vermilion heights", "Cupid's bow", "Philtral length", "Commissure asymmetry"],
    findings: [], cautions: ["A photograph cannot infer injected volume."] },
];

export const MODULE_BY_ID = Object.fromEntries(MODULES.map((m) => [m.id, m])) as Record<ModuleId, ModuleDef>;

export const VIEW_LABELS: Record<ViewId, string> = {
  frontal: "Frontal – neutral", frontal_smile: "Frontal – smile", right_lateral: "Right lateral", left_lateral: "Left lateral",
  right_oblique: "Right oblique (45°)", left_oblique: "Left oblique (45°)", basal: "Basal",
};
export const CORE_VIEWS: ViewId[] = ["frontal", "right_lateral", "left_lateral", "right_oblique", "left_oblique", "basal"];
