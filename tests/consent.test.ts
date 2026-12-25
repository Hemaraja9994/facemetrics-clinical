import { describe, expect, it } from "vitest";
import { currentConsent, type ConsentEntry } from "@/lib/consent";

const e = (scope: ConsentEntry["scope"], status: ConsentEntry["status"], at: string): ConsentEntry =>
  ({ id: at, scope, status, signed_on: null, form_ref: null, note: null, recorded_by: "x", recorded_at: at });

describe("currentConsent", () => {
  it("falls back to the registration answers", () => {
    const c = currentConsent([], { consent_photography: 1, consent_publication: 0 });
    expect(c.clinical.status).toBe("given");
    expect(c.teaching.status).toBe("declined");
    expect(c.publication.status).toBe("declined");
    expect(c.research.status).toBe("declined");
  });
  it("uses the latest entry per scope, so a withdrawal wins", () => {
    const c = currentConsent([e("publication", "given", "2026-01-01 10:00:00"), e("publication", "withdrawn", "2026-03-01 10:00:00"), e("teaching", "given", "2026-01-01 10:00:00")], { consent_photography: 1, consent_publication: 1 });
    expect(c.publication.status).toBe("withdrawn");
    expect(c.teaching.status).toBe("given");
  });
});
