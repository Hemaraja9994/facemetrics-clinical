import { describe, expect, it } from "vitest";
import { compareCardAndIris, formatMmWithMargin, mmErrorMargin, SCALE_MISMATCH_PCT } from "@/lib/measure/scaleCheck";
import { codedFileName, findPii, redactPii } from "@/lib/pii";
import { parseVoiceCommand } from "@/lib/voice";
import { scoreProm, scoreSchnos } from "@/lib/proms";
import { warpMesh, ZERO_SLIDERS, approxMeasures } from "@/lib/simulator";
import { dynamicMetrics } from "@/lib/dynamic";
import { needsGuardian } from "@/lib/consent";
import { skullParts } from "@/lib/skull";
import type { CalibrationStatus } from "@/lib/types";

const card = (mmPerPx: number): CalibrationStatus => ({
  kind: "scale_reference", p1: { x: 0, y: 0 }, p2: { x: 10, y: 0 }, knownMm: 10, mmPerPx, method: "card",
});

describe("scale mismatch and mm margin", () => {
  it("warns when card and iris scales diverge beyond the clinical threshold", () => {
    const close = compareCardAndIris(card(0.3), 0.31)!;
    expect(close.mismatch).toBe(false);
    const far = compareCardAndIris(card(0.3), 0.4)!;
    expect(far.divergePct).toBeGreaterThan(SCALE_MISMATCH_PCT);
    expect(far.mismatch).toBe(true);
  });
  it("prints a ± margin beside millimetre readings", () => {
    expect(mmErrorMargin(20, 8)).toBeCloseTo(1.6);
    expect(formatMmWithMargin(20, 8, true)).toBe("≈ 20.0 ± 1.6 mm");
  });
});

describe("PII helpers", () => {
  it("finds phones, emails and hospital IDs and redacts them", () => {
    const text = "Patient name: Jane Doe UHID: AB12345 phone +91 98765 43210 mail jane@example.com";
    const hits = findPii(text);
    expect(hits.some((h) => h.kind === "hospital_id")).toBe(true);
    expect(hits.some((h) => h.kind === "email")).toBe(true);
    expect(redactPii(text)).not.toMatch(/jane@example.com/);
  });
  it("replaces original filenames with coded names", () => {
    expect(codedFileName("AT-ABC", "application/pdf")).toBe("AT-ABC.pdf");
  });
});

describe("voice commands", () => {
  it("maps spoken phrases to clinical actions", () => {
    expect(parseVoiceCommand("Capture")).toBe("capture");
    expect(parseVoiceCommand("please next view")).toBe("next_view");
    expect(parseVoiceCommand("retake")).toBe("retake");
    expect(parseVoiceCommand("measure")).toBe("measure");
    expect(parseVoiceCommand("hello there")).toBeNull();
  });
});

describe("SCHNOS and FOE", () => {
  it("scores SCHNOS domains on a 0-100 scale", () => {
    const answers = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`q${i + 1}`, 5]));
    expect(scoreSchnos(answers)?.obstruction).toBe(100);
    expect(scoreProm("SCHNOS", answers)).toBe(100);
    expect(scoreProm("FOE", { q1: 4, q2: 4, q3: 4, q4: 4, q5: 4, q6: 4 })).toBe(100);
  });
});

describe("simulator and dynamic metrics", () => {
  it("leaves the mesh unchanged at zero sliders", () => {
    const mesh = Array.from({ length: 478 }, (_, i) => ({ x: i, y: i + 10 }));
    const out = warpMesh(mesh, ZERO_SLIDERS);
    expect(out[1]).toEqual(mesh[1]);
    expect(approxMeasures(mesh)?.alarWidthPx).toBeGreaterThan(0);
  });
  it("computes smile symmetry from blendshapes", () => {
    const m = dynamicMetrics({ mouthSmileLeft: 0.8, mouthSmileRight: 0.8, browOuterUpLeft: 0.2, browOuterUpRight: 0.2, browInnerUp: 0.1 });
    expect(m.smileSymmetry).toBeCloseTo(1);
  });
});

describe("guardian consent and skull overlay", () => {
  it("requires guardian fields under 18", () => {
    expect(needsGuardian(17)).toBe(true);
    expect(needsGuardian(18)).toBe(false);
  });
  it("builds labelled bone parts from a 478-point mesh", () => {
    const mesh = Array.from({ length: 478 }, (_, i) => ({ x: i / 100, y: i / 120, z: 0 }));
    expect(skullParts(mesh).map((p) => p.id)).toContain("mandible");
  });
});
