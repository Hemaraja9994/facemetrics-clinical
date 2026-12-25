/** Settings an admin can change in the app. */
export type UseMode = "research" | "clinic";
export type PhotoStorage = "cloud" | "local";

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
  clinic_name: string;
  lead_clinician: string;
  clinic_logo: string;
  clinic_contact: string;
  report_footer: string;
  locale: string;
  time_zone: string;
  idle_minutes: number;
  photo_storage: PhotoStorage;
}

export const DEFAULT_SETTINGS: AppSettings = {
  mode: "research",
  ai_enabled: true,
  ethics_ref: "",
  institution: "",
  study_target_n: 0,
  clinic_name: "FaceMetrics Clinical",
  lead_clinician: "",
  clinic_logo: "",
  clinic_contact: "",
  report_footer: "",
  locale: "en-IN",
  time_zone: "Asia/Kolkata",
  idle_minutes: 15,
  photo_storage: "cloud",
};

export function aiLabel(mode: UseMode): string {
  return mode === "research" ? "AI draft for clinical validation – not for diagnosis" : "AI-assisted – reviewed by the clinician";
}

export function clinicTitle(s: Pick<AppSettings, "clinic_name" | "institution">): string {
  return s.clinic_name.trim() || s.institution.trim() || "FaceMetrics Clinical";
}
