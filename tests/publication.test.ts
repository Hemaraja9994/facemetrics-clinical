import { describe, expect, it } from "vitest";
import { anonymousFileName, defaultEyeBar, eyeBarFromLandmarks } from "@/lib/publication";

describe("eye bar", () => {
  it("runs along the outer eye corners and reaches past them", () => {
    const bar = eyeBarFromLandmarks([{ id: "ex_R", x: 100, y: 200 }, { id: "ex_L", x: 300, y: 200 }])!;
    expect(bar.cx).toBe(200);
    expect(bar.cy).toBe(200);
    expect(bar.angle).toBe(0);
    expect(bar.w).toBe(300);
    expect(bar.h).toBeGreaterThan(40);
  });
  it("follows a tilted eye line", () => {
    const bar = eyeBarFromLandmarks([{ id: "ex_R", x: 0, y: 0 }, { id: "ex_L", x: 100, y: 100 }])!;
    expect(bar.angle).toBeCloseTo(Math.PI / 4);
  });
  it("is tall enough to cover the eye opening", () => {
    const bar = eyeBarFromLandmarks([{ id: "ex_R", x: 0, y: 100 }, { id: "ex_L", x: 200, y: 100 }, { id: "ulm_R", x: 40, y: 70 }, { id: "llm_R", x: 40, y: 130 }])!;
    expect(bar.h).toBeGreaterThanOrEqual(96);
  });
  it("falls back to the pupils", () => {
    const bar = eyeBarFromLandmarks([{ id: "pupil_R", x: 100, y: 50 }, { id: "pupil_L", x: 200, y: 50 }])!;
    expect(bar.w).toBeCloseTo(220);
  });
  it("gives no bar without two eye points", () => {
    expect(eyeBarFromLandmarks([{ id: "prn", x: 1, y: 2 }, { id: "ex_R", x: 3, y: 4 }])).toBeNull();
  });
  it("offers a starting bar for lateral photos", () => {
    expect(defaultEyeBar(1000, 1500)).toEqual({ cx: 500, cy: 600, w: 500, h: 120, angle: 0 });
  });
});

describe("file name", () => {
  it("is random and carries no identifiers", () => {
    expect(anonymousFileName(() => 0)).toBe("figure-aaaaaaaa.jpg");
    expect(anonymousFileName()).toMatch(/^figure-[a-z0-9]{8}\.jpg$/);
  });
});
