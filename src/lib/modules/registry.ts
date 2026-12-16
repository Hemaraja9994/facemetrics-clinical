import type { ModuleId, ViewId } from "../types";
import type { MeasurementDef } from "../measure/engine";
import { RHINOPLASTY_MEASUREMENTS, RHINOPLASTY_PLANNED } from "./rhinoplasty";
import { EYELID_MEASUREMENTS } from "./eyelid";
import { LIP_MEASUREMENTS } from "./lip";
import { FACENECK_MEASUREMENTS } from "./faceneck";
import { OTOPLASTY_MEASUREMENTS } from "./otoplasty";

export interface ModuleDef {
  id: ModuleId;
  name: string;
  status: "active" | "preview" | "planned";
  /** Standard photographic series for the procedure (Henderson et al. 2005), in capture order. */
  views: ViewId[];
  /** Extra views taken when indicated (e.g. animation photos for facial reanimation). Not counted as missing. */
  optionalViews?: ViewId[];
  /** Framing for the close-up series, after Henderson et al. 2005. */
  framing: { ratio: string; format: "Vertical" | "Horizontal"; crop: string; note?: string };
  measurements: MeasurementDef[];
  planned: string[];
  /** Surgeon-entered findings captured as structured fields */
  findings: { key: string; label: string; type: "text" | "select" | "boolean"; options?: string[] }[];
  cautions: string[];
}


const POSTOP_COMMON: ModuleDef["findings"] = [
  { key: "postop_edema", label: "Edema (clinical impression)", type: "select", options: ["none", "mild", "moderate", "marked"] },
  { key: "postop_ecchymosis", label: "Ecchymosis (clinical impression)", type: "select", options: ["none", "mild", "moderate", "marked"] },
  { key: "postop_erythema", label: "Erythema", type: "select", options: ["none", "mild", "moderate", "marked"] },
  { key: "postop_wound", label: "Wound: separation / crusting / drainage", type: "text" },
  { key: "postop_scar", label: "Scar characteristics (where visible)", type: "text" },
  { key: "postop_infection_signs", label: "Visible infection-related changes – for clinician review", type: "boolean" },
];

export const MODULES: ModuleDef[] = [
  {
    id: "rhinoplasty", name: "Rhinoplasty", status: "active",
    views: ["frontal", "right_oblique", "left_oblique", "right_lateral", "left_lateral", "right_lateral_smile", "basal"],
    optionalViews: ["frontal_smile"],
    framing: { ratio: "1:3", format: "Vertical", crop: "Nose close-up, framed upright, plus the 5-view head series and the worm's-eye (basal) view at 1:10." },
    measurements: RHINOPLASTY_MEASUREMENTS, planned: RHINOPLASTY_PLANNED,
    findings: [
      { key: "previous_surgery", label: "Previous nasal surgery", type: "text" },
      { key: "trauma", label: "History of nasal trauma", type: "text" },
      { key: "septal_deviation_clinical", label: "Septal deviation (clinical exam)", type: "select", options: ["none", "mild", "moderate", "severe"] },
      { key: "airway_complaint", label: "Nasal airway complaint", type: "boolean" },
      { key: "dorsal_irregularity", label: "Dorsal irregularity (post-op)", type: "select", options: ["none", "palpable only", "visible"] },
      { key: "supratip_fullness", label: "Supratip fullness (post-op)", type: "select", options: ["none", "mild", "moderate", "marked"] },
      ...POSTOP_COMMON,
    ],
    cautions: ["Objective observations only – no diagnosis.", "Profile angles depend on natural head position; check pose before comparing visits."],
  },
  {
    id: "blepharoplasty_brow", name: "Blepharoplasty & brow lift", status: "active",
    views: ["frontal", "right_oblique", "left_oblique", "right_lateral", "left_lateral", "eyes_closed", "eyes_upgaze", "eyes_squint", "brow_raised", "brow_frown"],
    framing: { ratio: "1:5 eyes, 1:6 brows", format: "Horizontal", crop: "Eye close-ups framed across both eyes and brows; brow views framed from hairline to nose tip; plus the 5-view head series at 1:10." },
    measurements: EYELID_MEASUREMENTS,
    planned: ["Levator excursion (needs controlled down-/up-gaze capture with frontalis stabilised)", "Lower lid bags, tear trough, malar festoons (contour/segmentation)"],
    findings: [
      { key: "levator_function", label: "Levator function (mm, clinical)", type: "text" },
      { key: "pupils", label: "Pupils", type: "text" },
      { key: "ocular_motility", label: "Ocular motility", type: "text" },
      { key: "bell_phenomenon", label: "Bell phenomenon present", type: "boolean" },
      { key: "visual_field", label: "Visual field (where indicated)", type: "text" },
      { key: "ocular_surface", label: "Ocular surface status", type: "text" },
      { key: "snap_back", label: "Snap-back test", type: "select", options: ["normal", "slow", "absent"] },
      { key: "distraction", label: "Distraction test (mm)", type: "text" },
      { key: "canthal_laxity", label: "Canthal tendon laxity", type: "select", options: ["none", "mild", "moderate", "severe"] },
      { key: "globe_prominence", label: "Globe prominence", type: "text" },
      { key: "dry_eye", label: "Dry-eye symptoms", type: "boolean" },
      { key: "postop_conjunctival_injection", label: "Conjunctival injection (post-op)", type: "boolean" },
      { key: "postop_lid_malposition", label: "Lid malposition (post-op): retraction / ectropion / entropion", type: "text" },
      ...POSTOP_COMMON,
    ],
    cautions: ["True ptosis cannot be diagnosed from photography alone; levator function, pupils, motility, Bell phenomenon and visual fields need clinical examination.", "Wording to use: “Photographic appearance consistent with possible upper eyelid ptosis – clinical confirmation required.”", "MRD uses the iris-centre estimate; confirm with the corneal light-reflex protocol."],
  },
  {
    id: "face_neck_lift", name: "Face & neck lift", status: "active",
    views: ["frontal", "right_oblique", "left_oblique", "right_lateral", "left_lateral"],
    optionalViews: ["frontal_smile", "frontal_pucker", "nose_wrinkle", "eyes_closed_tight", "brow_raised"],
    framing: { ratio: "1:10 face, 1:6 neck", format: "Vertical", crop: "Whole head and neck for the face lift; for neck or chin work, frame from the lips to the collarbones (horizontal).", note: "For facial nerve or reanimation cases, add the animation views: smile, pucker, wrinkle nose, close eyes tight and raise eyebrows." },
    measurements: FACENECK_MEASUREMENTS,
    planned: ["Jowl and prejowl contour curves (segmentation + clinician review)", "Platysmal bands, rhytid and photodamage grading (validated rubric required)"],
    findings: [
      { key: "facial_nerve", label: "Facial nerve function (document pre-op)", type: "text" },
      { key: "skin_laxity", label: "Skin laxity", type: "select", options: ["mild", "moderate", "severe"] },
      { key: "platysmal_bands", label: "Platysmal bands", type: "select", options: ["none", "at rest", "on animation"] },
      { key: "hairline", label: "Hairline position / displacement", type: "text" },
      { key: "flag_rapid_swelling", label: "FLAG: rapidly increasing swelling (possible haematoma) – review now", type: "boolean" },
      { key: "flag_asymmetry", label: "FLAG: significant new asymmetry", type: "boolean" },
      { key: "flag_skin_discoloration", label: "FLAG: skin discoloration / necrosis-like change", type: "boolean" },
      { key: "flag_facial_weakness", label: "FLAG: new facial weakness", type: "boolean" },
      { key: "pixie_ear", label: "Pixie-ear / tragal distortion", type: "boolean" },
      ...POSTOP_COMMON,
    ],
    cautions: ["Do not calculate a “lift amount” from unregistered before/after images: rotation, lighting, expression, weight and distance can mimic change.", "Flags are prompts for clinician review, not automated alerts or diagnoses."],
  },
  {
    id: "otoplasty", name: "Otoplasty", status: "active",
    views: ["frontal", "posterior", "right_oblique", "left_oblique", "right_lateral", "left_lateral", "basal"],
    framing: { ratio: "1:3", format: "Vertical", crop: "Ear close-ups framed upright, plus the 5-view head series at 1:10 with the back (posterior) and worm's-eye views. Secure the hair away from both ears." },
    measurements: OTOPLASTY_MEASUREMENTS,
    planned: ["Antihelix shape descriptors (clinician-annotated contour)", "Prominence from calibrated 3D capture"],
    findings: [
      { key: "antihelix_fold", label: "Antihelical fold", type: "select", options: ["well formed", "effaced", "absent"] },
      { key: "conchal_excess", label: "Conchal excess", type: "boolean" },
      { key: "surgeon_target", label: "Surgeon-selected target (recorded separately from baseline)", type: "text" },
      ...POSTOP_COMMON,
    ],
    cautions: ["Remove hair from the ears; capture both ears fully.", "Do not hard-code a universal ear projection, angle or target.", "Natural asymmetry exists; report each feature separately."],
  },
  {
    id: "lip", name: "Lip augmentation / reduction", status: "active",
    views: ["frontal", "frontal_pucker", "frontal_smile", "right_oblique", "left_oblique", "right_lateral", "left_lateral", "basal"],
    framing: { ratio: "1:4", format: "Horizontal", crop: "Lip close-ups framed across, plus the 5-view head series and the worm's-eye view at 1:9.", note: "In the relaxed view the lips should be slightly apart, to show the fullness of the lower lip." },
    measurements: LIP_MEASUREMENTS,
    planned: ["Paramedian vermilion heights", "Vermilion border contour curve"],
    findings: [
      { key: "product_volume", label: "Product and volume injected (from procedure record)", type: "text" },
      { key: "lumps_nodules", label: "Lumps / nodules", type: "boolean" },
      { key: "vascular_signs", label: "Blanching / livedo / vascular compromise signs – review now", type: "boolean" },
      ...POSTOP_COMMON,
    ],
    cautions: ["Standardise lip posture, dental support and expression across visits; rest and smile are separate tasks.", "A photograph cannot infer injected volume, tissue thickness or implant size.", "Keep baseline, early post-op and settled follow-up as separate timepoints."],
  },
];

export const MODULE_BY_ID = Object.fromEntries(MODULES.map((m) => [m.id, m])) as Record<ModuleId, ModuleDef>;

export const VIEW_LABELS: Record<ViewId, string> = {
  frontal: "Frontal – neutral", frontal_smile: "Frontal – smile", right_lateral: "Right lateral", left_lateral: "Left lateral",
  right_oblique: "Right oblique (45°)", left_oblique: "Left oblique (45°)", basal: "Basal (worm's eye)",
  right_lateral_smile: "Right lateral – smile", posterior: "Posterior (from behind)",
  frontal_pucker: "Frontal – pucker / whistle", nose_wrinkle: "Frontal – wrinkle nose",
  eyes_closed: "Eyes closed (close-up)", eyes_closed_tight: "Eyes closed tight", eyes_upgaze: "Eyes looking up (close-up)", eyes_squint: "Eyes squinting (close-up)",
  brow_raised: "Brows raised", brow_frown: "Deep frown",
};

/** Every view the app accepts. */
export const ALL_VIEWS = Object.keys(VIEW_LABELS) as ViewId[];

/** All views of a module: the standard series first, then the optional ones. */
export const moduleViews = (m: ModuleDef): ViewId[] => [...m.views, ...(m.optionalViews ?? []).filter((v) => !m.views.includes(v))];

/** Source of the procedure-specific views and framing. */
export const PHOTO_STANDARD_CITATION = "Henderson JL, Larrabee WF Jr, Krieger BD. Photographic standards for facial plastic surgery. Arch Facial Plast Surg. 2005;7(5):331-333.";

/** Patient preparation before any photograph (Henderson et al. 2005). */
export const PHOTO_PREPARATION = [
  "Written consent for photography is recorded before any photograph.",
  "Hair clipped or banded back, so the forehead and both ears are clear.",
  "Glasses and jewellery removed; a plain gown, so no collar hides the neck.",
  "Light make-up is acceptable; remove all make-up before resurfacing or when the skin itself is being assessed.",
];
export const CORE_VIEWS: ViewId[] = ["frontal", "right_lateral", "left_lateral", "right_oblique", "left_oblique", "basal"];

/** Session timepoints offered in the app: pre-op, post-op days, then months. */
export const TIMEPOINTS = ["pre", "pod1", "pod3", "pod7", "pod14", "m1", "m3", "m6", "m12"];
