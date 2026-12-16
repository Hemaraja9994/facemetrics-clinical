/**
 * Readable dates in Indian Standard Time.
 * The database stores UTC either as ISO ("2026-12-16T09:42:00Z") or as SQLite text ("2026-12-16 09:42:00").
 */
export const APP_TIME_ZONE = "Asia/Kolkata";

export function parseStamp(value: string | null | undefined): Date | null {
  if (!value) return null;
  let s = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) s += "T00:00:00Z";
  else if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s)) s = s.replace(" ", "T");
  if (/T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) s += "Z";
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

const dateFmt = new Intl.DateTimeFormat("en-IN", { timeZone: APP_TIME_ZONE, day: "numeric", month: "short", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-IN", { timeZone: APP_TIME_ZONE, hour: "numeric", minute: "2-digit", hour12: true });

/** "16 Dec 2026" */
export function formatDate(value: string | null | undefined, empty = "—"): string {
  const d = parseStamp(value);
  return d ? dateFmt.format(d) : empty;
}

/** "16 Dec 2026, 3:12 pm" */
export function formatDateTime(value: string | null | undefined, empty = "—"): string {
  const d = parseStamp(value);
  return d ? `${dateFmt.format(d)}, ${timeFmt.format(d).toLowerCase()}` : empty;
}

/** Calendar day in India, as YYYY-MM-DD, for filters and grouping. */
export function dayKey(value: string | null | undefined): string | null {
  const d = parseStamp(value);
  if (!d) return null;
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
