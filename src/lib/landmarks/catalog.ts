import type { PatientSide, ViewId } from "../types";

/**
 * Clinical landmark catalogue and its mapping to MediaPipe Face Landmarker
 * (478-point mesh) indices.
 *
 * MAPPING_VERSION must be bumped whenever an index changes, so stored
 * landmark sets remain traceable.
 *
 * How the indices were chosen: from Google's canonical_face_model.obj
 * (mediapipe/modules/face_geometry/data). For example pronasale = the vertex
 * with maximum anterior projection (index 4). Mesh indices are approximations
 * of anatomical points: every auto landmark must be reviewable and
 * correctable by the clinician. Points marked `meshQuality: "approximate"`
 * are known to be weak surrogates (e.g. trichion – the mesh ends above the
 * brows and does not see the hairline).
 *
 * Side convention: PATIENT side. MediaPipe index 33 (image-left in an
 * un-mirrored frontal photo) is the patient's RIGHT exocanthion.
 */
export const MAPPING_VERSION = "fm-map-1.1.0";

export interface LandmarkDef {
  id: string;
  name: string;
  abbreviation: string;
  side: PatientSide;
  definition: string;
  /** Views where this landmark is annotated */
  views: ViewId[];
  /** MediaPipe mesh index (frontal/oblique only). Omit for clinician-only points. */
  mesh?: number;
  /** Average of several mesh indices (e.g. stomion) */
  meshAvg?: number[];
  meshQuality?: "good" | "approximate";
  source: "brief" | "guide" | "standard";
}

const FO: ViewId[] = ["frontal", "frontal_smile", "right_oblique", "left_oblique"];
const LAT: ViewId[] = ["right_lateral", "left_lateral"];

export const LANDMARKS: LandmarkDef[] = [
  // ---- Midline ----
  { id: "tr", name: "Trichion (mesh top, approximate)", abbreviation: "Tr*", side: "midline", definition: "Upper forehead mesh boundary. The true hairline must be placed by the clinician.", views: [...FO, ...LAT], mesh: 10, meshQuality: "approximate", source: "standard" },
  { id: "g", name: "Glabella", abbreviation: "G", side: "midline", definition: "Most prominent midline point between the eyebrows.", views: [...FO, ...LAT], mesh: 9, meshQuality: "good", source: "brief" },
  { id: "n", name: "Nasion (soft tissue)", abbreviation: "N", side: "midline", definition: "Deepest point of the soft-tissue concavity overlying the frontonasal suture.", views: [...FO, ...LAT], mesh: 168, meshQuality: "good", source: "brief" },
  { id: "rhi", name: "Rhinion (approximate)", abbreviation: "Rhi", side: "midline", definition: "Junction of bony and cartilaginous dorsum, mid-dorsum surrogate.", views: [...FO, ...LAT], mesh: 195, meshQuality: "approximate", source: "standard" },
  { id: "prn", name: "Pronasale", abbreviation: "Prn", side: "midline", definition: "Most anterior (projected) point of the nasal tip.", views: [...FO, ...LAT, "basal"], mesh: 4, meshQuality: "good", source: "brief" },
  { id: "cm", name: "Columella point", abbreviation: "Cm", side: "midline", definition: "Most anterior point of the columella, used for the columellolabial (nasolabial) angle.", views: [...FO, ...LAT, "basal"], mesh: 94, meshQuality: "approximate", source: "brief" },
  { id: "sn", name: "Subnasale", abbreviation: "Sn", side: "midline", definition: "Midline junction of columella base and upper lip.", views: [...FO, ...LAT, "basal"], mesh: 2, meshQuality: "good", source: "guide" },
  { id: "ls", name: "Labrale superius", abbreviation: "Ls", side: "midline", definition: "Most anterior point of the upper vermilion (profile); central upper vermilion border (frontal).", views: [...FO, ...LAT], mesh: 0, meshQuality: "good", source: "guide" },
  { id: "sto", name: "Stomion", abbreviation: "Sto", side: "midline", definition: "Midline point where the gently closed lips meet.", views: [...FO, ...LAT], meshAvg: [13, 14], meshQuality: "good", source: "guide" },
  { id: "li", name: "Labrale inferius", abbreviation: "Li", side: "midline", definition: "Most anterior point of the lower vermilion (profile); central lower vermilion border (frontal).", views: [...FO, ...LAT], mesh: 17, meshQuality: "good", source: "guide" },
  { id: "pg", name: "Pogonion (soft tissue)", abbreviation: "Pg", side: "midline", definition: "Most anterior midline point of the soft-tissue chin.", views: [...FO, ...LAT], mesh: 199, meshQuality: "approximate", source: "standard" },
  { id: "me", name: "Menton (soft tissue)", abbreviation: "Me", side: "midline", definition: "Lowest midline point of the chin.", views: [...FO, ...LAT], mesh: 152, meshQuality: "good", source: "guide" },
  // ---- Profile-only (clinician placed) ----
  { id: "ac_R", name: "Alar crease (right)", abbreviation: "Ac", side: "R", definition: "Deepest point of the alar-facial groove in profile (Goode projection).", views: ["right_lateral"], source: "standard" },
  { id: "ac_L", name: "Alar crease (left)", abbreviation: "Ac", side: "L", definition: "Deepest point of the alar-facial groove in profile (Goode projection).", views: ["left_lateral"], source: "standard" },
  { id: "sp", name: "Supratip point", abbreviation: "Sp", side: "midline", definition: "Deepest point of the supratip break in profile.", views: LAT, source: "brief" },
  { id: "cs", name: "Cervicomental point", abbreviation: "C", side: "midline", definition: "Deepest point of the cervicomental junction (profile).", views: LAT, source: "guide" },
  // ---- Bilateral (R = patient right) ----
  { id: "en_R", name: "Endocanthion (right)", abbreviation: "En", side: "R", definition: "Medial canthus.", views: FO, mesh: 133, meshQuality: "good", source: "guide" },
  { id: "en_L", name: "Endocanthion (left)", abbreviation: "En", side: "L", definition: "Medial canthus.", views: FO, mesh: 362, meshQuality: "good", source: "guide" },
  { id: "ex_R", name: "Exocanthion (right)", abbreviation: "Ex", side: "R", definition: "Lateral canthus.", views: FO, mesh: 33, meshQuality: "good", source: "guide" },
  { id: "ex_L", name: "Exocanthion (left)", abbreviation: "Ex", side: "L", definition: "Lateral canthus.", views: FO, mesh: 263, meshQuality: "good", source: "guide" },
  { id: "pupil_R", name: "Pupil centre (right)", abbreviation: "P", side: "R", definition: "Iris-centre estimate; corneal reflex protocol to be confirmed by clinician.", views: FO, mesh: 468, meshQuality: "approximate", source: "guide" },
  { id: "pupil_L", name: "Pupil centre (left)", abbreviation: "P", side: "L", definition: "Iris-centre estimate; corneal reflex protocol to be confirmed by clinician.", views: FO, mesh: 473, meshQuality: "approximate", source: "guide" },
  { id: "ulm_R", name: "Upper lid margin (right)", abbreviation: "ULM", side: "R", definition: "Upper eyelid margin at the pupil axis.", views: FO, mesh: 159, meshQuality: "approximate", source: "guide" },
  { id: "ulm_L", name: "Upper lid margin (left)", abbreviation: "ULM", side: "L", definition: "Upper eyelid margin at the pupil axis.", views: FO, mesh: 386, meshQuality: "approximate", source: "guide" },
  { id: "llm_R", name: "Lower lid margin (right)", abbreviation: "LLM", side: "R", definition: "Lower eyelid margin at the pupil axis.", views: FO, mesh: 145, meshQuality: "approximate", source: "guide" },
  { id: "llm_L", name: "Lower lid margin (left)", abbreviation: "LLM", side: "L", definition: "Lower eyelid margin at the pupil axis.", views: FO, mesh: 374, meshQuality: "approximate", source: "guide" },
  { id: "brm_R", name: "Brow medial (right)", abbreviation: "Br-m", side: "R", definition: "Medial brow sample point.", views: FO, mesh: 107, meshQuality: "approximate", source: "guide" },
  { id: "brm_L", name: "Brow medial (left)", abbreviation: "Br-m", side: "L", definition: "Medial brow sample point.", views: FO, mesh: 336, meshQuality: "approximate", source: "guide" },
  { id: "brc_R", name: "Brow central (right)", abbreviation: "Br-c", side: "R", definition: "Central brow sample point.", views: FO, mesh: 105, meshQuality: "approximate", source: "guide" },
  { id: "brc_L", name: "Brow central (left)", abbreviation: "Br-c", side: "L", definition: "Central brow sample point.", views: FO, mesh: 334, meshQuality: "approximate", source: "guide" },
  { id: "brl_R", name: "Brow lateral (right)", abbreviation: "Br-l", side: "R", definition: "Lateral brow sample point.", views: FO, mesh: 70, meshQuality: "approximate", source: "guide" },
  { id: "brl_L", name: "Brow lateral (left)", abbreviation: "Br-l", side: "L", definition: "Lateral brow sample point.", views: FO, mesh: 300, meshQuality: "approximate", source: "guide" },
  { id: "al_R", name: "Alare (right)", abbreviation: "Al", side: "R", definition: "Most lateral point of the alar contour.", views: [...FO, "basal"], mesh: 129, meshQuality: "approximate", source: "brief" },
  { id: "al_L", name: "Alare (left)", abbreviation: "Al", side: "L", definition: "Most lateral point of the alar contour.", views: [...FO, "basal"], mesh: 358, meshQuality: "approximate", source: "brief" },
  { id: "sbal_R", name: "Alar base / subalare (right)", abbreviation: "Sbal", side: "R", definition: "Point where the alar base meets the upper lip.", views: [...FO, "basal"], mesh: 64, meshQuality: "approximate", source: "brief" },
  { id: "sbal_L", name: "Alar base / subalare (left)", abbreviation: "Sbal", side: "L", definition: "Point where the alar base meets the upper lip.", views: [...FO, "basal"], mesh: 294, meshQuality: "approximate", source: "brief" },
  { id: "ch_R", name: "Cheilion (right)", abbreviation: "Ch", side: "R", definition: "Oral commissure.", views: FO, mesh: 61, meshQuality: "good", source: "guide" },
  { id: "ch_L", name: "Cheilion (left)", abbreviation: "Ch", side: "L", definition: "Oral commissure.", views: FO, mesh: 291, meshQuality: "good", source: "guide" },
  { id: "cph_R", name: "Cupid's bow peak (right)", abbreviation: "Cph", side: "R", definition: "Peak of the upper vermilion.", views: FO, mesh: 37, meshQuality: "approximate", source: "guide" },
  { id: "cph_L", name: "Cupid's bow peak (left)", abbreviation: "Cph", side: "L", definition: "Peak of the upper vermilion.", views: FO, mesh: 267, meshQuality: "approximate", source: "guide" },
  { id: "zy_R", name: "Lateral face point (right)", abbreviation: "Zy*", side: "R", definition: "Lateral facial contour at cheek level (bizygomatic surrogate).", views: FO, mesh: 234, meshQuality: "approximate", source: "standard" },
  { id: "zy_L", name: "Lateral face point (left)", abbreviation: "Zy*", side: "L", definition: "Lateral facial contour at cheek level (bizygomatic surrogate).", views: FO, mesh: 454, meshQuality: "approximate", source: "standard" },
  // ---- Basal view (clinician placed) ----
  { id: "nos_R_lat", name: "Nostril lateral point (right)", abbreviation: "Nos-l", side: "R", definition: "Most lateral point of the nostril aperture (basal view).", views: ["basal"], source: "brief" },
  { id: "nos_R_med", name: "Nostril medial point (right)", abbreviation: "Nos-m", side: "R", definition: "Most medial point of the nostril aperture (basal view).", views: ["basal"], source: "brief" },
  { id: "nos_R_ap", name: "Nostril apex (right)", abbreviation: "Nos-a", side: "R", definition: "Apex (anterior end) of the nostril long axis.", views: ["basal"], source: "brief" },
  { id: "nos_R_base", name: "Nostril base (right)", abbreviation: "Nos-b", side: "R", definition: "Posterior end of the nostril long axis.", views: ["basal"], source: "brief" },
  { id: "nos_L_lat", name: "Nostril lateral point (left)", abbreviation: "Nos-l", side: "L", definition: "Most lateral point of the nostril aperture (basal view).", views: ["basal"], source: "brief" },
  { id: "nos_L_med", name: "Nostril medial point (left)", abbreviation: "Nos-m", side: "L", definition: "Most medial point of the nostril aperture (basal view).", views: ["basal"], source: "brief" },
  { id: "nos_L_ap", name: "Nostril apex (left)", abbreviation: "Nos-a", side: "L", definition: "Apex (anterior end) of the nostril long axis.", views: ["basal"], source: "brief" },
  { id: "nos_L_base", name: "Nostril base (left)", abbreviation: "Nos-b", side: "L", definition: "Posterior end of the nostril long axis.", views: ["basal"], source: "brief" },
  // ---- Phase 2: eyelid ----
  { id: "il_R", name: "Inferior limbus (right)", abbreviation: "IL", side: "R", definition: "Lowest point of the corneal limbus (iris edge) in primary gaze.", views: FO, mesh: 472, meshQuality: "approximate", source: "standard" },
  { id: "il_L", name: "Inferior limbus (left)", abbreviation: "IL", side: "L", definition: "Lowest point of the corneal limbus (iris edge) in primary gaze.", views: FO, mesh: 477, meshQuality: "approximate", source: "standard" },
  { id: "crease_R", name: "Upper lid crease (right)", abbreviation: "LC", side: "R", definition: "Upper eyelid skin crease at the pupil axis (clinician placed).", views: FO, source: "brief" },
  { id: "crease_L", name: "Upper lid crease (left)", abbreviation: "LC", side: "L", definition: "Upper eyelid skin crease at the pupil axis (clinician placed).", views: FO, source: "brief" },
  // ---- Phase 2: jaw / neck ----
  { id: "go_R", name: "Gonion region (right)", abbreviation: "Go*", side: "R", definition: "Soft-tissue mandibular angle region (mesh surrogate; contour-defined).", views: FO, mesh: 172, meshQuality: "approximate", source: "guide" },
  { id: "go_L", name: "Gonion region (left)", abbreviation: "Go*", side: "L", definition: "Soft-tissue mandibular angle region (mesh surrogate; contour-defined).", views: FO, mesh: 397, meshQuality: "approximate", source: "guide" },
  { id: "jaw1_R", name: "Jawline contour 1 (right)", abbreviation: "J1", side: "R", definition: "Mandibular border contour sample.", views: FO, mesh: 136, meshQuality: "approximate", source: "guide" },
  { id: "jaw2_R", name: "Jawline contour 2 (right)", abbreviation: "J2", side: "R", definition: "Mandibular border contour sample (pre-jowl).", views: FO, mesh: 150, meshQuality: "approximate", source: "guide" },
  { id: "jaw3_R", name: "Jawline contour 3 (right)", abbreviation: "J3", side: "R", definition: "Mandibular border contour sample (prejowl sulcus region).", views: FO, mesh: 176, meshQuality: "approximate", source: "guide" },
  { id: "jaw1_L", name: "Jawline contour 1 (left)", abbreviation: "J1", side: "L", definition: "Mandibular border contour sample.", views: FO, mesh: 365, meshQuality: "approximate", source: "guide" },
  { id: "jaw2_L", name: "Jawline contour 2 (left)", abbreviation: "J2", side: "L", definition: "Mandibular border contour sample (pre-jowl).", views: FO, mesh: 379, meshQuality: "approximate", source: "guide" },
  { id: "jaw3_L", name: "Jawline contour 3 (left)", abbreviation: "J3", side: "L", definition: "Mandibular border contour sample (prejowl sulcus region).", views: FO, mesh: 400, meshQuality: "approximate", source: "guide" },
  { id: "smt", name: "Submental tangent point", abbreviation: "Smt", side: "midline", definition: "Point on the submental skin line between menton and the cervicomental point (profile).", views: LAT, source: "guide" },
  { id: "nk", name: "Anterior neck point", abbreviation: "Nk", side: "midline", definition: "Point on the anterior neck tangent below the cervicomental point (profile).", views: LAT, source: "guide" },
  // ---- Phase 2: ear (clinician placed) ----
  { id: "sa_R", name: "Superaurale (right)", abbreviation: "Sa", side: "R", definition: "Highest point of the helix.", views: ["right_lateral", "right_oblique"], source: "guide" },
  { id: "sa_L", name: "Superaurale (left)", abbreviation: "Sa", side: "L", definition: "Highest point of the helix.", views: ["left_lateral", "left_oblique"], source: "guide" },
  { id: "lob_R", name: "Subaurale (right)", abbreviation: "Lob", side: "R", definition: "Lowest point of the soft-tissue lobule.", views: ["right_lateral", "right_oblique"], source: "guide" },
  { id: "lob_L", name: "Subaurale (left)", abbreviation: "Lob", side: "L", definition: "Lowest point of the soft-tissue lobule.", views: ["left_lateral", "left_oblique"], source: "guide" },
  { id: "pra_R", name: "Preaurale (right)", abbreviation: "Pra", side: "R", definition: "Most anterior point of the pinna (ear base).", views: ["right_lateral"], source: "guide" },
  { id: "pra_L", name: "Preaurale (left)", abbreviation: "Pra", side: "L", definition: "Most anterior point of the pinna (ear base).", views: ["left_lateral"], source: "guide" },
  { id: "pa_R", name: "Postaurale (right)", abbreviation: "Pa", side: "R", definition: "Most posterior point of the helix.", views: ["right_lateral"], source: "guide" },
  { id: "pa_L", name: "Postaurale (left)", abbreviation: "Pa", side: "L", definition: "Most posterior point of the helix.", views: ["left_lateral"], source: "guide" },
  { id: "t_R", name: "Tragion (right)", abbreviation: "Tr", side: "R", definition: "Notch at the superior margin of the tragus (fixed convention).", views: ["right_lateral"], source: "guide" },
  { id: "t_L", name: "Tragion (left)", abbreviation: "Tr", side: "L", definition: "Notch at the superior margin of the tragus (fixed convention).", views: ["left_lateral"], source: "guide" },
  ...(["R", "L"] as const).flatMap((sd) => (["up", "mid", "low"] as const).flatMap((lv) => [
    { id: `hx_${lv}_${sd}`, name: `Helix rim, ${lv === "mid" ? "middle" : lv === "up" ? "upper" : "lower"} third (${sd === "R" ? "right" : "left"})`, abbreviation: `Hx-${lv[0]}`, side: sd, definition: "Most lateral helical rim point at this level (frontal view).", views: ["frontal"] as ViewId[], source: "guide" as const },
    { id: `hd_${lv}_${sd}`, name: `Head surface, ${lv === "mid" ? "middle" : lv === "up" ? "upper" : "lower"} third (${sd === "R" ? "right" : "left"})`, abbreviation: `Hd-${lv[0]}`, side: sd, definition: "Adjacent head (temporal/mastoid) surface at the same level (frontal view).", views: ["frontal"] as ViewId[], source: "guide" as const },
  ])),
];

export const LANDMARK_BY_ID: Record<string, LandmarkDef> = Object.fromEntries(
  LANDMARKS.map((l) => [l.id, l]),
);

export function landmarksForView(view: ViewId): LandmarkDef[] {
  return LANDMARKS.filter((l) => l.views.includes(view));
}

/**
 * The side of the face turned away from the camera in an oblique or lateral view
 * (right_* views show the patient's right side, so the left is the far side).
 * The mesh only guesses those points, so they are not placed or listed there.
 */
export function isFarSide(side: PatientSide, view: ViewId): boolean {
  if (side === "midline") return false;
  if (view === "right_oblique" || view === "right_lateral") return side === "L";
  if (view === "left_oblique" || view === "left_lateral") return side === "R";
  return false;
}
