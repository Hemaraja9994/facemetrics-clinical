/** Clinic locale presets for dates and numbers. */

export const LOCALE_PRESETS = [
  { id: "en-IN", label: "India (English)", timeZone: "Asia/Kolkata" },
  { id: "en-GB", label: "United Kingdom", timeZone: "Europe/London" },
  { id: "en-US", label: "United States", timeZone: "America/New_York" },
  { id: "en-AU", label: "Australia", timeZone: "Australia/Sydney" },
  { id: "en-AE", label: "United Arab Emirates", timeZone: "Asia/Dubai" },
  { id: "en-SG", label: "Singapore", timeZone: "Asia/Singapore" },
] as const;

export type LocaleId = (typeof LOCALE_PRESETS)[number]["id"];

export function isLocaleId(x: unknown): x is LocaleId {
  return LOCALE_PRESETS.some((p) => p.id === x);
}

export function presetFor(id: string) {
  return LOCALE_PRESETS.find((p) => p.id === id) ?? LOCALE_PRESETS[0];
}
