/** Settings an admin can change in the app. */
export type UseMode = "research" | "clinic";

export interface AppSettings {
  /** research = clinical validation study; clinic = routine clinical use. */
  mode: UseMode;
  /** AI dictation and drafting on or off. */
  ai_enabled: boolean;
  /** Ethics committee approval / registration shown on reports, e.g. "IEC 123/2026, CTRI/2026/12/000000". */
  ethics_ref: string;
  /** Institution name printed at the top of reports. */
  institution: string;
  /** Planned number of subjects for the study (0 = not set), shown on the study cockpit. */
  study_target_n: number;
}

export const DEFAULT_SETTINGS: AppSettings = { mode: "research", ai_enabled: true, ethics_ref: "", institution: "", study_target_n: 0 };

export function aiLabel(mode: UseMode): string {
  return mode === "research" ? "AI draft for clinical validation – not for diagnosis" : "AI-assisted – reviewed by the clinician";
}
