import type { ReferenceRange } from "../types";

/**
 * Indian population reference data – kept SEPARATE from measurement code.
 * Rules (Measurement Guide p.2): values vary by population, age, sex and
 * protocol; never treat them as a surgical target.
 *
 * Only values that were read directly from the cited source are entered.
 * `verified: "abstract"` means the number was taken from the PubMed abstract;
 * a clinician should confirm against the full text and add SDs.
 * Add new rows via the Reference page (clinician_entered) or a reviewed PR.
 */
export const REFERENCE_VERSION = "fm-ref-india-0.2.0";

export const INDIAN_REFERENCES: ReferenceRange[] = [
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
  { topic: "Nasal morphology, Lingayat population, Mysuru (South India), n=305", doi: "10.4103/jomfp.jomfp_538_23" },
  { topic: "Pre/post rhinoplasty angles, Indian patients (patient cohort, not normative), n=51", doi: "10.1007/s12070-023-03958-0" },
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
  return [...INDIAN_REFERENCES, ...extra].filter((r) => r.measurementId === measurementId && (!sex || r.sex === sex || r.sex === "all") && (!population || r.population === population));
}

export function populations(extra: ReferenceRange[] = []): string[] {
  return [...new Set([...INDIAN_REFERENCES, ...extra].map((r) => r.population))].sort();
}

/** Descriptive z-score (only when mean and SD exist and units match). Never a diagnosis. */
export function zScore(value: number | null, ref: ReferenceRange): number | null {
  if (value === null || ref.mean === undefined || !ref.sd) return null;
  return (value - ref.mean) / ref.sd;
}
