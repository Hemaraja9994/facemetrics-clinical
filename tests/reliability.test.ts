import { describe, expect, it } from "vitest";
import { blandAltman, fQuantile, icc21, icc31, iccBand, tQuantile } from "../src/lib/stats/reliability";

// Shrout & Fleiss (1979) Table 2: 6 targets rated by 4 judges.
const SF = [
  [9, 2, 5, 8],
  [6, 1, 3, 2],
  [8, 4, 6, 8],
  [7, 1, 2, 6],
  [10, 5, 6, 9],
  [6, 2, 4, 7],
];

describe("ICC", () => {
  it("matches Shrout & Fleiss ICC(2,1) with McGraw & Wong CI", () => {
    const r = icc21(SF);
    expect(r.value).toBeCloseTo(0.290, 3);
    expect(r.lower).toBeCloseTo(0.019, 2);
    expect(r.upper).toBeCloseTo(0.761, 2);
  });
  it("matches Shrout & Fleiss ICC(3,1) with CI", () => {
    const r = icc31(SF);
    expect(r.value).toBeCloseTo(0.715, 3);
    expect(r.lower).toBeCloseTo(0.342, 2);
    expect(r.upper).toBeCloseTo(0.946, 2);
  });
  it("is 1 for identical columns that vary across rows", () => {
    expect(icc31([[1, 1], [2, 2], [5, 5]]).value).toBeCloseTo(1, 6);
  });
  it("labels bands by Koo & Li", () => {
    expect(iccBand(0.4)).toBe("poor");
    expect(iccBand(0.8)).toBe("good");
    expect(iccBand(0.95)).toBe("excellent");
  });
});

describe("distributions", () => {
  it("F and t quantiles match tables", () => {
    expect(fQuantile(0.975, 5, 15)).toBeCloseTo(3.576, 2);
    expect(tQuantile(0.975, 10)).toBeCloseTo(2.228, 2);
    expect(tQuantile(0.975, 1000)).toBeCloseTo(1.962, 2);
  });
});

describe("Bland–Altman", () => {
  it("computes bias and limits of agreement", () => {
    const a = [10, 12, 11, 13, 9];
    const b = [9, 12, 10, 12, 10];
    const r = blandAltman(a, b);
    expect(r.bias).toBeCloseTo(0.4, 6);
    expect(r.sd).toBeCloseTo(Math.sqrt(0.8), 6);
    expect(r.upper - r.bias).toBeCloseTo(1.96 * r.sd, 6);
    expect(r.biasCi[0]).toBeLessThan(r.bias);
  });
});
