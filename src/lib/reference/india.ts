import type { ReferenceRange } from "../types";

/**
 * Indian population reference data – kept SEPARATE from measurement code.
 * Rules (Measurement Guide p.2): values vary by population, age, sex and
 * protocol; never treat them as a surgical target.
 *
 * Only values that were read directly from the cited source are entered.
 * `verified: "abstract"` means the number was taken from the PubMed abstract;
 * a clinician should confirm against the full text and add SDs.
 * `verified: "full_text"` means the values were read from the paper's tables.
 * Measurements with no row here show "No published Indian reference yet".
 * Add new rows via the Reference page (clinician_entered) or a reviewed PR.
 */
export const REFERENCE_VERSION = "fm-ref-india-0.5.1";

/* Textbook values shared by Dr Drishti (read from the books themselves, Dec 2026). */
const GHAISAS = {
  verified: "textbook" as const,
  kind: "norm" as const,
  source: {
    citation: "Ghaisas V. Indian Ethnic Rhinoplasty: A Surgical Guide. Singapore: Springer; 2021.",
    doi: "10.1007/978-981-16-2478-0",
  },
};
const DANIEL = {
  population: "Aesthetic ideal (textbook)",
  verified: "textbook" as const,
  kind: "ideal" as const,
  n: undefined,
  source: {
    citation: "Daniel RK. Mastering Rhinoplasty. 2nd ed. Berlin, Heidelberg: Springer-Verlag; 2010. ISBN 978-3-642-01401-7.",
    doi: "",
  },
};

/* Dr Drishti's master table: Kerala cohort means ± SD (§2) and commonly cited aesthetic references (§1, §4). */
const TABLE = {
  population: "Aesthetic reference (master table)",
  verified: "textbook" as const,
  kind: "ideal" as const,
  n: undefined,
  source: {
    citation: "Dr Drishti Gulla. Comprehensive Facial Anthropometry Master Table (rhinoplasty thesis working reference), Dec 2026. Kerala and Zojaji values were checked against the original papers in Dec 2026.",
    doi: "",
  },
};
const ZOJAJI = {
  citation: "Zojaji R, Sobhani E, Keshavarzmanesh M, Dehghan P, Meshkat M. The Association Between Facial Proportions and Patient Satisfaction After Rhinoplasty: A Prospective Study. Plast Surg (Oakv). 2019;27(2):167-172. Ranges from its Table 1 (Ideal Facial Proportions).",
  doi: "10.1177/2292550319826097",
};
function kerala(id: string, mM: number, sM: number, mF: number, sF: number, unit: ReferenceRange["unit"], what: string): ReferenceRange[] {
  const base = {
    measurementId: id, unit, n: 250, population: "Kerala, India, adults 18–40", verified: "full_text" as const, kind: "norm" as const,
    method: `${what}; standardised 2D photographs, cohort mean ± SD (not a universal Indian norm)${unit === "mm" ? "; the paper reports cm, shown here in mm" : ""}`,
    book: "Kerala cohort (Chitta & Malathi 2023), via Dr Drishti's master table, §2; checked against the paper",
    source: {
      citation: "Chitta M, Malathi L. Facial Anthropometric Analysis of a Representative Subset in an Average Kerala Population: A Pilot Study. Indian J Plast Surg. 2023;56(3):238-244.",
      doi: "10.1055/s-0043-1761596",
    },
  };
  return [{ ...base, sex: "M", mean: mM, sd: sM }, { ...base, sex: "F", mean: mF, sd: sF }];
}

/** Values from the reference books, labelled by book, chapter and page. */
export const BOOK_REFERENCES: ReferenceRange[] = [
  // Ghaisas – Indian Ethnic Rhinoplasty (Indian values first)
  { measurementId: "nasal_index_frontal", population: "India (all regions)", sex: "all", mean: 72.81, sd: 7.29, unit: "%",
    method: "Textbook summary of Indian anthropometric studies; mesorrhine 70–85", book: "Ghaisas 2021, Ch. 2, p. 10", ...GHAISAS },
  { measurementId: "nasal_length_frontal", population: "North India", sex: "all", mean: 50.48, unit: "mm", n: 1000,
    method: "Direct anthropometry, 1000 noses from 5 regions (Mehta & Srivastava 2017, as cited); this is the North Indian mean", book: "Ghaisas 2021, Ch. 2, pp. 4–5", ...GHAISAS },
  { measurementId: "nasal_width", population: "North India", sex: "all", mean: 36.59, unit: "mm", n: 1000,
    method: "Direct anthropometry, 1000 noses from 5 regions (Mehta & Srivastava 2017, as cited); this is the North Indian mean", book: "Ghaisas 2021, Ch. 2, pp. 4–5", ...GHAISAS },
  { measurementId: "nasofrontal_angle", population: "Indian noses (author's clinical norm)", sex: "all", mean: 130, unit: "deg",
    method: "Surgeon's clinical norm for Indian patients (\"around 130 degrees\")", book: "Ghaisas 2021, Ch. 3, pp. 17, 19", ...GHAISAS },
  { measurementId: "nasolabial_angle", population: "Indian noses (author's clinical norm)", sex: "M", low: 90, high: 95, unit: "deg",
    method: "Surgeon's clinical norm for Indian patients", book: "Ghaisas 2021, Ch. 3, p. 19", ...GHAISAS },
  { measurementId: "nasolabial_angle", population: "Indian noses (author's clinical norm)", sex: "F", low: 100, high: 110, unit: "deg",
    method: "Surgeon's clinical norm for Indian patients", book: "Ghaisas 2021, Ch. 3, p. 19", ...GHAISAS },
  { measurementId: "nasofacial_angle", population: "Indian noses (author's clinical norm)", sex: "all", low: 30, high: 40, unit: "deg",
    method: "Surgeon's clinical norm for Indian patients", book: "Ghaisas 2021, Ch. 3, p. 19", ...GHAISAS },
  // Daniel – Mastering Rhinoplasty (aesthetic ideals)
  { measurementId: "nasofacial_angle", sex: "F", mean: 34, unit: "deg", method: "Classical art standard, measured from a vertical through the ideal nasion to the tip",
    book: "Daniel 2010, Ch. 3, p. 72", ...DANIEL },
  { measurementId: "nasofacial_angle", sex: "M", mean: 36, unit: "deg", method: "Classical art standard, measured from a vertical through the ideal nasion to the tip",
    book: "Daniel 2010, Ch. 3, p. 72", ...DANIEL },
  { measurementId: "nasal_length_midface_ratio", sex: "all", mean: 0.67, unit: "ratio",
    method: "Ideal nasal length N–Ti = 0.67 × midfacial height (the book's midfacial height ends at the alar base; the app uses G–Sn)", book: "Daniel 2010, Ch. 2, p. 50 (Fig. 2.19)", ...DANIEL },
  { measurementId: "alar_intercanthal_ratio", sex: "all", high: 1, unit: "ratio",
    method: "Alar width (Al–Al) should not exceed the intercanthal width (En–En)", book: "Daniel 2010, Ch. 2, p. 42", ...DANIEL },
  // Dr Drishti's master table (Comprehensive Facial Anthropometry Master Table, Dec 2026)
  ...kerala("nasal_width", 42.1, 4.5, 39.8, 3.6, "mm", "Al–Al"),
  ...kerala("lip_width", 55.6, 5.1, 53.9, 5.0, "mm", "Intercommissural width Ch–Ch"),
  ...kerala("lower_face_height", 60.7, 6.8, 57.9, 8.2, "mm", "Lower facial height (the paper measured Sn–Gn; this app measures Sn–Me, so the app value runs slightly longer)"),
  ...kerala("nasofrontal_angle", 121.3, 11.4, 131.7, 7.8, "deg", "Nasofrontal angle"),
  ...kerala("nasolabial_angle", 79.9, 10.6, 84.1, 8.3, "deg", "Nasolabial angle"),
  ...kerala("nasofacial_angle", 38.6, 5.1, 36.6, 4.7, "deg", "Nasofacial angle"),
  { measurementId: "nasofrontal_angle", sex: "all", low: 115, high: 130, unit: "deg", method: "Commonly cited aesthetic range", book: "Dr Drishti's master table, §4", ...TABLE },
  { measurementId: "nasofrontal_angle", sex: "M", low: 120, high: 130, unit: "deg", method: "Prospective rhinoplasty study, sex-specific range", book: "Zojaji 2019, Table 1, via Dr Drishti's master table, §4; checked against the paper", ...TABLE, source: ZOJAJI },
  { measurementId: "nasofrontal_angle", sex: "F", low: 115, high: 125, unit: "deg", method: "Prospective rhinoplasty study, sex-specific range", book: "Zojaji 2019, Table 1, via Dr Drishti's master table, §4; checked against the paper", ...TABLE, source: ZOJAJI },
  { measurementId: "nasomental_angle", sex: "all", low: 120, high: 132, unit: "deg", method: "Commonly cited aesthetic range (dorsal line N–Prn and Prn–Pg)", book: "Dr Drishti's master table, §4; same range in Zojaji 2019, Table 1", ...TABLE, source: ZOJAJI },
  { measurementId: "goode_ratio", sex: "all", low: 0.55, high: 0.6, unit: "ratio", method: "Commonly cited Goode ratio (tip projection ÷ nasal length)", book: "Dr Drishti's master table, §4", ...TABLE },
  { measurementId: "third_upper", sex: "all", mean: 33.3, unit: "%", method: "Neoclassical canon: each facial third about one third of Tr–Me; not a population norm (Farkas 1999 questions it)", book: "Dr Drishti's master table, §1", ...TABLE },
  { measurementId: "third_middle", sex: "all", mean: 33.3, unit: "%", method: "Neoclassical canon: each facial third about one third of Tr–Me; not a population norm (Farkas 1999 questions it)", book: "Dr Drishti's master table, §1", ...TABLE },
  { measurementId: "third_lower", sex: "all", mean: 33.3, unit: "%", method: "Neoclassical canon: each facial third about one third of Tr–Me; not a population norm (Farkas 1999 questions it)", book: "Dr Drishti's master table, §1", ...TABLE },
  { measurementId: "alar_intercanthal_ratio", sex: "all", mean: 1, unit: "ratio", method: "Neoclassical canon: nasal width about equal to intercanthal distance; not consistently supported across populations", book: "Dr Drishti's master table, §1", ...TABLE },
  { measurementId: "nasal_mouth_ratio", sex: "all", mean: 0.67, unit: "ratio", method: "Neoclassical canon: mouth width about 1.5 × nasal width (so nasal ÷ mouth ≈ 0.67); not consistently supported across populations", book: "Dr Drishti's master table, §1", ...TABLE },
];

const LINGAYAT = {
  population: "South India (Lingayat, Mysuru), adults 20+",
  method: "Direct anthropometry (digital vernier caliper); photo values here are 2D photogrammetry",
  verified: "full_text" as const,
  source: {
    citation: "Premraj M, Muralidhar NV, Abhinandithe KS. Morphometric variations of nasal morphology in an ethnic population of South India. J Oral Maxillofac Pathol 2025;29(1):30-34. Means and SDs pooled across the age groups of Table 4 (the abstract's 85 mm / 120 mm figures disagree with the paper's own tables).",
    doi: "10.4103/jomfp.jomfp_538_23",
  },
};

export const INDIAN_REFERENCES: ReferenceRange[] = [
  { measurementId: "nasal_width", sex: "M", mean: 36.8, sd: 3.3, unit: "mm", n: 240, ...LINGAYAT },
  { measurementId: "nasal_width", sex: "F", mean: 36.3, sd: 3.4, unit: "mm", n: 65, ...LINGAYAT },
  { measurementId: "nasal_length_frontal", sex: "M", mean: 51.6, sd: 4.8, unit: "mm", n: 240, ...LINGAYAT },
  { measurementId: "nasal_length_frontal", sex: "F", mean: 51.1, sd: 4.2, unit: "mm", n: 65, ...LINGAYAT },
  { measurementId: "nasal_index_frontal", sex: "M", mean: 71.3, sd: 8.96, unit: "%", n: 240, ...LINGAYAT },
  { measurementId: "nasal_index_frontal", sex: "F", mean: 71.05, sd: 8.18, unit: "%", n: 65, ...LINGAYAT },
  {
    measurementId: "nasal_width", population: "Central India (AIIMS Nagpur), adults", sex: "M", mean: 37.7, unit: "mm",
    method: "Direct (manual) anthropometry", n: 141, verified: "abstract",
    source: { citation: "Fidvi AI et al. Anthropometry of Nose – Central India Population. J Craniofac Surg 2026;37(3-4):e201-e205", doi: "10.1097/SCS.0000000000012109" },
  },
  {
    measurementId: "nasal_width", population: "Central India (AIIMS Nagpur), adults", sex: "F", mean: 34.75, unit: "mm",
    method: "Direct (manual) anthropometry", n: 61, verified: "abstract",
    source: { citation: "Fidvi AI et al. J Craniofac Surg 2026;37(3-4):e201-e205", doi: "10.1097/SCS.0000000000012109" },
  },
  {
    measurementId: "nasal_index_frontal", population: "Central India (AIIMS Nagpur), adults", sex: "all", mean: 85, unit: "%",
    method: "2D photogrammetry (manual method gave 79)", n: 200, verified: "abstract",
    source: { citation: "Fidvi AI et al. J Craniofac Surg 2026;37(3-4):e201-e205", doi: "10.1097/SCS.0000000000012109" },
  },
];

/** Sources identified for full-text extraction (values not yet entered). */
export const PENDING_SOURCES = [
  { topic: "Angular nasal parameters (nasofrontal, columellolabial, nasofacial), north-east India, n=150", doi: "10.1007/s12663-023-02020-4" },
  { topic: "Angular soft-tissue profile norms, Indian adults 18–25 y, n=300", doi: "10.4103/ijdr.IJDR_496_16" },
  { topic: "Facial and nasal soft-tissue norms, South Indian adults 18–30 y, n=136", doi: "10.1007/s12663-024-02314-1" },
  { topic: "Agarwal S et al. Effect of Rhinoplasty on Various Angles of Nose on Ideal Position and Alignment in Indian Population. Indian J Otolaryngol Head Neck Surg. 2023;75(4):3229-3234. Pre/post rhinoplasty angles in 51 patients (a patient cohort, not a norm; cited in Dr Drishti's master table for context)", doi: "10.1007/s12070-023-03958-0" },
];

/** Row shape of the reference_ranges table (clinician-entered). */
export interface ReferenceRow { id: string; measurement_id: string; population: string; sex: "M" | "F" | "all"; mean: number; sd: number | null; unit: ReferenceRange["unit"]; method: string; n: number | null; citation: string; doi: string | null }

export function rowToRange(r: ReferenceRow): ReferenceRange {
  return { measurementId: r.measurement_id, population: r.population, sex: r.sex, mean: r.mean, sd: r.sd ?? undefined, unit: r.unit, method: r.method, n: r.n ?? undefined,
    source: { citation: r.citation, doi: r.doi ?? "" }, verified: "clinician_entered" };
}

/**
 * Reference rows for a measurement: built-in Indian set plus clinician-entered rows,
 * optionally restricted to one population (multi-population selector).
 */
export function findReferences(measurementId: string, sex?: "M" | "F", extra: ReferenceRange[] = [], population?: string): ReferenceRange[] {
  return [...INDIAN_REFERENCES, ...BOOK_REFERENCES, ...extra].filter((r) => {
    if (r.measurementId !== measurementId || (sex && r.sex !== sex && r.sex !== "all")) return false;
    if (!population) return true;
    if (population === "__south_india") return /india|kerala|mangaluru|nagpur|south/i.test(r.population) && !/aesthetic ideal/i.test(r.population);
    if (population === "__global") return /aesthetic|ideal|textbook|master table/i.test(r.population);
    return r.population === population;
  });
}

export function populations(extra: ReferenceRange[] = []): string[] {
  return [...new Set([...INDIAN_REFERENCES, ...BOOK_REFERENCES, ...extra].map((r) => r.population))].sort();
}

/** Where a value sits against a published range: "below", "within" or "above". Null when the row has no range. */
export function rangePosition(value: number | null, ref: ReferenceRange): "below" | "within" | "above" | null {
  if (value === null || (ref.low === undefined && ref.high === undefined)) return null;
  if (ref.low !== undefined && value < ref.low) return "below";
  if (ref.high !== undefined && value > ref.high) return "above";
  return "within";
}

/** The reference value as plain text: "72.81 ± 7.29 %", "90–95°", "≤ 1". */
export function refValueText(ref: ReferenceRange): string {
  const u = ref.unit === "deg" ? "°" : ref.unit === "ratio" ? "" : ` ${ref.unit}`;
  if (ref.low !== undefined && ref.high !== undefined) return `${ref.low}–${ref.high}${u}`;
  if (ref.high !== undefined) return `≤ ${ref.high}${u}`;
  if (ref.low !== undefined) return `≥ ${ref.low}${u}`;
  return `${ref.mean}${ref.sd ? ` ± ${ref.sd}` : ""}${u}`;
}

/** Descriptive z-score (only when mean and SD exist and units match). Never a diagnosis. */
export function zScore(value: number | null, ref: ReferenceRange): number | null {
  if (value === null || ref.mean === undefined || !ref.sd) return null;
  return (value - ref.mean) / ref.sd;
}
