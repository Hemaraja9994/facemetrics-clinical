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
export const REFERENCE_VERSION = "fm-ref-india-0.1.0";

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

export function findReferences(measurementId: string, sex?: "M" | "F"): ReferenceRange[] {
  return INDIAN_REFERENCES.filter((r) => r.measurementId === measurementId && (!sex || r.sex === sex || r.sex === "all"));
}

/** Descriptive z-score (only when mean and SD exist and units match). Never a diagnosis. */
export function zScore(value: number | null, ref: ReferenceRange): number | null {
  if (value === null || ref.mean === undefined || !ref.sd) return null;
  return (value - ref.mean) / ref.sd;
}
