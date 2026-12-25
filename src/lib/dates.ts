/**
 * Readable dates. Defaults stay Indian Standard Time so existing clinics keep the same stamps.
 * Admins can change locale and time zone in clinic settings.
 */
import { presetFor } from "./locale";

export let APP_TIME_ZONE = "Asia/Kolkata";
export let APP_LOCALE = "en-IN";

export function applyLocale(locale: string, timeZone?: string) {
  const p = presetFor(locale);
  APP_LOCALE = locale || p.id;
  APP_TIME_ZONE = timeZone || p.timeZone;
}

export function parseStamp(value: string | null | undefined): Date | null {
  if (!value) return null;
  let s = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) s += "T00:00:00Z";
  else if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s)) s = s.replace(" ", "T");
  if (/T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) s += "Z";
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function dateFmt() {
  return new Intl.DateTimeFormat(APP_LOCALE, { timeZone: APP_TIME_ZONE, day: "numeric", month: "short", year: "numeric" });
}
function timeFmt() {
  return new Intl.DateTimeFormat(APP_LOCALE, { timeZone: APP_TIME_ZONE, hour: "numeric", minute: "2-digit", hour12: true });
}

/** "16 Dec 2026" */
export function formatDate(value: string | null | undefined, empty = "—"): string {
  const d = parseStamp(value);
  return d ? dateFmt().format(d) : empty;
}

/** "16 Dec 2026, 3:12 pm" */
export function formatDateTime(value: string | null | undefined, empty = "—"): string {
  const d = parseStamp(value);
  return d ? `${dateFmt().format(d)}, ${timeFmt().format(d).toLowerCase()}` : empty;
}

/** Calendar day in the clinic time zone, as YYYY-MM-DD, for filters and grouping. */
export function dayKey(value: string | null | undefined): string | null {
  const d = parseStamp(value);
  if (!d) return null;
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
