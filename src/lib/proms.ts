/**
 * Patient-reported outcome measures (PROMs) for nasal surgery.
 *
 * NOSE: Stewart MG et al. Development and validation of the Nasal Obstruction Symptom Evaluation (NOSE) scale.
 *   Otolaryngol Head Neck Surg 2004;130:157-63. Free to use; the AAO-HNS Foundation asks users to cite the study.
 *   5 items, 0-4 each, sum x 5 = 0-100 (higher = worse obstruction).
 * ROE: Alsarraf R et al. Measuring cosmetic facial plastic surgery outcomes: a pilot study.
 *   Arch Facial Plast Surg 2001;3:198-201. 6 items, 0-4 each, sum / 24 x 100 = 0-100 (higher = more satisfied).
 *
 * FACE-Q is licensed separately (Q-Portfolio / MSKCC) and is not included.
 */

export type PromId = "NOSE" | "ROE";

export interface PromItem { key: string; text: string; options: string[] }
export interface PromBand { upTo: number; label: string; tone: "good" | "mid" | "poor" }
export interface PromDef {
  id: PromId;
  name: string;
  short: string;
  stem: string;
  items: PromItem[];
  higherIsBetter: boolean;
  bands: PromBand[];
  bandSource: string;
  citation: string;
  terms: string;
  modules: string[];
}

const NOSE_OPTS = ["Not a problem", "Very mild problem", "Moderate problem", "Fairly bad problem", "Severe problem"];
const ROE_SAT = ["Not at all", "Somewhat", "Moderately", "Very much", "Completely"];

export const PROMS: Record<PromId, PromDef> = {
  NOSE: {
    id: "NOSE",
    name: "Nasal Obstruction Symptom Evaluation (NOSE)",
    short: "NOSE",
    stem: "Over the past month, how much of a problem were the following conditions for you?",
    items: [
      { key: "q1", text: "Nasal congestion or stuffiness", options: NOSE_OPTS },
      { key: "q2", text: "Nasal blockage or obstruction", options: NOSE_OPTS },
      { key: "q3", text: "Trouble breathing through my nose", options: NOSE_OPTS },
      { key: "q4", text: "Trouble sleeping", options: NOSE_OPTS },
      { key: "q5", text: "Unable to get enough air through my nose during exercise or exertion", options: NOSE_OPTS },
    ],
    higherIsBetter: false,
    bands: [
      { upTo: 25, label: "Mild", tone: "good" },
      { upTo: 50, label: "Moderate", tone: "mid" },
      { upTo: 75, label: "Severe", tone: "poor" },
      { upTo: 100, label: "Extreme", tone: "poor" },
    ],
    bandSource: "Severity classes from Lipan and Most, Arch Facial Plast Surg 2013;15:358-61 (5–25 mild, 30–50 moderate, 55–75 severe, 80–100 extreme).",
    citation: "Stewart MG, Witsell DL, Smith TL, et al. Otolaryngol Head Neck Surg 2004;130:157-63.",
    terms: "Free to use; the AAO-HNS Foundation asks that the original study is cited.",
    modules: ["rhinoplasty"],
  },
  ROE: {
    id: "ROE",
    name: "Rhinoplasty Outcome Evaluation (ROE)",
    short: "ROE",
    stem: "Please answer each question about your nose as it is now.",
    items: [
      { key: "q1", text: "How well do you like the appearance of your nose?", options: ROE_SAT },
      { key: "q2", text: "How well are you able to breathe through your nose?", options: ROE_SAT },
      { key: "q3", text: "How much do you feel your friends and loved ones like your nose?", options: ROE_SAT },
      { key: "q4", text: "Do you think your current nasal appearance limits your social or professional activities?", options: ["Always", "Usually", "Sometimes", "Rarely", "Never"] },
      { key: "q5", text: "How confident are you that your nasal appearance is the best that it can be?", options: ROE_SAT },
      { key: "q6", text: "Would you like to surgically alter the appearance or function of your nose?", options: ["Definitely", "Most likely", "Possibly", "Probably not", "No"] },
    ],
    higherIsBetter: true,
    bands: [
      { upTo: 49.999, label: "Not satisfied", tone: "poor" },
      { upTo: 100, label: "Satisfied", tone: "good" },
    ],
    bandSource: "A total above 50 is commonly reported as a satisfied patient.",
    citation: "Alsarraf R, Larrabee WF Jr, Anderson S, et al. Arch Facial Plast Surg 2001;3:198-201.",
    terms: "Published questionnaire; no licence fee found. Cite the original study and use a validated translation where one exists.",
    modules: ["rhinoplasty"],
  },
};

export const PROM_LIST = Object.values(PROMS);

/** Returns the 0-100 score, or null when any item is unanswered or out of range. */
export function scoreProm(id: PromId, answers: Record<string, number>): number | null {
  const def = PROMS[id];
  let sum = 0;
  for (const it of def.items) {
    const v = answers[it.key];
    if (!Number.isInteger(v) || v < 0 || v > 4) return null;
    sum += v;
  }
  const raw = id === "NOSE" ? sum * 5 : (sum / (def.items.length * 4)) * 100;
  return Math.round(raw * 10) / 10;
}

export function promBand(id: PromId, score: number): PromBand {
  const def = PROMS[id];
  return def.bands.find((b) => score <= b.upTo) ?? def.bands[def.bands.length - 1];
}

export function isPromId(x: unknown): x is PromId {
  return x === "NOSE" || x === "ROE";
}
