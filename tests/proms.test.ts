import { describe, expect, it } from "vitest";
import { promBand, scoreProm } from "@/lib/proms";

describe("PROM scoring", () => {
  it("scores NOSE as sum x 5", () => {
    expect(scoreProm("NOSE", { q1: 4, q2: 4, q3: 4, q4: 4, q5: 4 })).toBe(100);
    expect(scoreProm("NOSE", { q1: 1, q2: 2, q3: 3, q4: 0, q5: 1 })).toBe(35);
    expect(promBand("NOSE", 35).label).toBe("Moderate");
    expect(promBand("NOSE", 20).label).toBe("Mild");
    expect(promBand("NOSE", 80).label).toBe("Extreme");
  });
  it("scores ROE as sum / 24 x 100", () => {
    expect(scoreProm("ROE", { q1: 4, q2: 4, q3: 4, q4: 4, q5: 4, q6: 4 })).toBe(100);
    expect(scoreProm("ROE", { q1: 3, q2: 3, q3: 2, q4: 3, q5: 2, q6: 3 })).toBe(66.7);
    expect(promBand("ROE", 66.7).label).toBe("Satisfied");
    expect(promBand("ROE", 41.7).label).toBe("Not satisfied");
  });
  it("refuses incomplete or out-of-range answers", () => {
    expect(scoreProm("NOSE", { q1: 1, q2: 2, q3: 3, q4: 0 })).toBeNull();
    expect(scoreProm("ROE", { q1: 5, q2: 3, q3: 2, q4: 3, q5: 2, q6: 3 })).toBeNull();
  });
});
