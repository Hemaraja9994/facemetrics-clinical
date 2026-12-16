import { describe, expect, it } from "vitest";
import { dayKey, formatDate, formatDateTime, parseStamp } from "../src/lib/dates";

describe("dates in Indian time", () => {
  it("reads SQLite and ISO stamps as UTC", () => {
    expect(parseStamp("2026-12-16 09:42:00")?.toISOString()).toBe("2026-12-16T09:42:00.000Z");
    expect(parseStamp("2026-12-16T09:42:00Z")?.toISOString()).toBe("2026-12-16T09:42:00.000Z");
    expect(parseStamp("not a date")).toBeNull();
  });
  it("shows the date and time in IST", () => {
    expect(formatDateTime("2026-12-16 09:42:00")).toBe("16 Dec 2026, 3:12 pm");
    expect(formatDate("2026-12-16 20:00:00")).toBe("17 Dec 2026");
    expect(formatDate(null)).toBe("—");
  });
  it("gives the Indian calendar day", () => {
    expect(dayKey("2026-12-16 20:00:00")).toBe("2026-12-17");
  });
});
