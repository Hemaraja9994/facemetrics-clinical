/**
 * Patient-reported outcome measures (PROMs) for nasal and facial surgery.
 *
 * NOSE: Stewart MG et al. Development and validation of the Nasal Obstruction Symptom Evaluation (NOSE) scale.
 *   Otolaryngol Head Neck Surg 2004;130:157-63. Free to use; the AAO-HNS Foundation asks users to cite the study.
 *   5 items, 0-4 each, sum x 5 = 0-100 (higher = worse obstruction).
 * ROE: Alsarraf R et al. Measuring cosmetic facial plastic surgery outcomes: a pilot study.
 *   Arch Facial Plast Surg 2001;3:198-201. 6 items, 0-4 each, sum / 24 x 100 = 0-100 (higher = more satisfied).
 * SCHNOS: Moubayed SP et al. The 10-Item Standardized Cosmesis and Health Nasal Outcomes Survey.
 *   JAMA Facial Plast Surg 2018;20:37-42. Items 0-5. SCHNOS-O and SCHNOS-C converted to 0-100.
 *   The stored score is the mean of the two domains so tracking stays on a 0-100 scale.
 * FOE: Alsarraf R. Outcomes research in facial plastic surgery: a review and new directions.
 *   Aesthetic Plast Surg 2000;24:192-7. Facial Outcome Evaluation, 6 items, 0-4, scored like ROE.
 *
 * FACE-Q is licensed separately (Q-Portfolio / MSKCC) and is not included.
 */

export type PromId = "NOSE" | "ROE" | "SCHNOS" | "FOE";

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
  /** Highest allowed answer index (4 for 0-4 scales, 5 for SCHNOS 0-5). */
  maxAnswer: number;
}

const NOSE_OPTS = ["Not a problem", "Very mild problem", "Moderate problem", "Fairly bad problem", "Severe problem"];
const ROE_SAT = ["Not at all", "Somewhat", "Moderately", "Very much", "Completely"];
const SCHNOS_OPTS = ["No problem", "Very mild problem", "Mild problem", "Moderate problem", "Severe problem", "Extreme problem"];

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
    maxAnswer: 4,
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
    maxAnswer: 4,
  },
  SCHNOS: {
    id: "SCHNOS",
    name: "Standardized Cosmesis and Health Nasal Outcomes Survey (SCHNOS)",
    short: "SCHNOS",
    stem: "Over the past month, how much of a problem was the following for you?",
    items: [
      { key: "q1", text: "Having a blocked or obstructed nose", options: SCHNOS_OPTS },
      { key: "q2", text: "Getting air through my nose during exercise", options: SCHNOS_OPTS },
      { key: "q3", text: "Having a congested nose", options: SCHNOS_OPTS },
      { key: "q4", text: "Breathing through my nose during sleep", options: SCHNOS_OPTS },
      { key: "q5", text: "Decreased mood and self-esteem due to my nose", options: SCHNOS_OPTS },
      { key: "q6", text: "The shape of my nasal tip", options: SCHNOS_OPTS },
      { key: "q7", text: "The straightness of my nose", options: SCHNOS_OPTS },
      { key: "q8", text: "The shape of my nose from the side", options: SCHNOS_OPTS },
      { key: "q9", text: "How well my nose suits my face", options: SCHNOS_OPTS },
      { key: "q10", text: "The overall symmetry of my nose", options: SCHNOS_OPTS },
    ],
    higherIsBetter: false,
    bands: [
      { upTo: 25, label: "Mild", tone: "good" },
      { upTo: 50, label: "Moderate", tone: "mid" },
      { upTo: 75, label: "Severe", tone: "poor" },
      { upTo: 100, label: "Extreme", tone: "poor" },
    ],
    bandSource: "Domain scores 0–100; higher means more bother. Obstruction is items 1–4; cosmesis is items 5–10.",
    citation: "Moubayed SP, Ioannidis JPA, Saltychev M, Most SP. JAMA Facial Plast Surg 2018;20:37-42.",
    terms: "Published questionnaire. Cite the original study. FACE-Q is not included because it needs a commercial licence.",
    modules: ["rhinoplasty"],
    maxAnswer: 5,
  },
  FOE: {
    id: "FOE",
    name: "Facial Outcome Evaluation (FOE)",
    short: "FOE",
    stem: "Please answer each question about your face as it is now.",
    items: [
      { key: "q1", text: "How well do you like the appearance of your face?", options: ROE_SAT },
      { key: "q2", text: "How much do you feel your friends and loved ones like your face?", options: ROE_SAT },
      { key: "q3", text: "Do you think your current facial appearance limits your social or professional activities?", options: ["Always", "Usually", "Sometimes", "Rarely", "Never"] },
      { key: "q4", text: "How confident are you that your facial appearance is the best that it can be?", options: ROE_SAT },
      { key: "q5", text: "Would you like to surgically alter the appearance of your face?", options: ["Definitely", "Most likely", "Possibly", "Probably not", "No"] },
      { key: "q6", text: "How well does your face photograph?", options: ROE_SAT },
    ],
    higherIsBetter: true,
    bands: [
      { upTo: 49.999, label: "Not satisfied", tone: "poor" },
      { upTo: 100, label: "Satisfied", tone: "good" },
    ],
    bandSource: "Scored like ROE: sum / 24 × 100. A total above 50 is commonly reported as satisfied.",
    citation: "Alsarraf R. Aesthetic Plast Surg 2000;24:192-7.",
    terms: "Published questionnaire; cite the original study.",
    modules: ["blepharoplasty_brow", "face_neck_lift", "otoplasty", "lip"],
    maxAnswer: 4,
  },
};

export const PROM_LIST = Object.values(PROMS);

export interface SchnosScores { obstruction: number; cosmesis: number; combined: number }

export function scoreSchnos(answers: Record<string, number>): SchnosScores | null {
  const vals: number[] = [];
  for (let i = 1; i <= 10; i++) {
    const v = answers[`q${i}`];
    if (!Number.isInteger(v) || v < 0 || v > 5) return null;
    vals.push(v);
  }
  const obstruction = Math.round((vals.slice(0, 4).reduce((a, b) => a + b, 0) / 20) * 1000) / 10;
  const cosmesis = Math.round((vals.slice(4).reduce((a, b) => a + b, 0) / 30) * 1000) / 10;
  const combined = Math.round(((obstruction + cosmesis) / 2) * 10) / 10;
  return { obstruction, cosmesis, combined };
}

/** Returns the 0-100 score, or null when any item is unanswered or out of range. */
export function scoreProm(id: PromId, answers: Record<string, number>): number | null {
  const def = PROMS[id];
  if (id === "SCHNOS") return scoreSchnos(answers)?.combined ?? null;
  let sum = 0;
  for (const it of def.items) {
    const v = answers[it.key];
    if (!Number.isInteger(v) || v < 0 || v > def.maxAnswer) return null;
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
  return x === "NOSE" || x === "ROE" || x === "SCHNOS" || x === "FOE";
}
