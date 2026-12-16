import { describe, it, expect } from "vitest";
import { computeImageStats, estimatePose, evaluateQuality, type NormLm } from "@/lib/quality/gates";

/** Build a 478-point synthetic mesh with only the pose-relevant points set, rotated by yaw/pitch. */
function mesh(yawDeg = 0, pitchDeg = 0, opts: { cx?: number; cy?: number; h?: number } = {}): NormLm[] {
  const { cx = 0.5, cy = 0.5, h = 0.6 } = opts;
  // canonical points (x right, y down, z toward camera negative) in face units
  const base: Record<number, [number, number, number]> = {
    10: [0, -0.5, 0], 152: [0, 0.5, 0], 234: [-0.4, 0, 0.1], 454: [0.4, 0, 0.1], 133: [-0.1, -0.15, 0], 362: [0.1, -0.15, 0], 4: [0, 0.05, -0.2],
  };
  const y = (yawDeg * Math.PI) / 180, p = (pitchDeg * Math.PI) / 180;
  const pts: NormLm[] = Array.from({ length: 478 }, () => ({ x: cx, y: cy, z: 0 }));
  for (const [i, [x0, y0, z0]] of Object.entries(base)) {
    // yaw about the vertical axis: positive turns patient's right cheek (x<0) toward camera (z more negative)
    const x1 = x0 * Math.cos(y) - z0 * Math.sin(y);
    const z1 = x0 * Math.sin(y) + z0 * Math.cos(y);
    // pitch: positive = chin up → chin (y>0) moves toward camera (z negative)
    const y2 = y0 * Math.cos(p) + z1 * Math.sin(p);
    const z2 = -y0 * Math.sin(p) + z1 * Math.cos(p);
    pts[+i] = { x: cx + x1 * h, y: cy + y2 * h, z: z2 * h };
  }
  return pts;
}

const goodStats = { meanLuma: 140, leftLuma: 138, rightLuma: 142, clippedFrac: 0.01, darkFrac: 0.01, sharpness: 120 };
const neutral = { mouthSmileLeft: 0.05, mouthSmileRight: 0.05, jawOpen: 0.02, eyeBlinkLeft: 0.1, eyeBlinkRight: 0.1 };

describe("pose estimation", () => {
  it("frontal ≈ 0/0/0", () => {
    const p = estimatePose(mesh(), 1, 1);
    expect(Math.abs(p.yaw)).toBeLessThan(0.5);
    expect(Math.abs(p.pitch)).toBeLessThan(0.5);
    expect(Math.abs(p.roll)).toBeLessThan(0.5);
  });
  it("yaw sign: +45 = right oblique", () => expect(estimatePose(mesh(45), 1, 1).yaw).toBeCloseTo(45, 0));
  it("pitch sign: + = chin up", () => expect(estimatePose(mesh(0, 10), 1, 1).pitch).toBeCloseTo(10, 0));
});

describe("quality gates", () => {
  const base = { frameW: 1920, frameH: 1080, blendshapes: neutral, stats: goodStats };
  it("accepts a good frontal capture", () => {
    const r = evaluateQuality({ ...base, view: "frontal", faces: [mesh(0, 0, { h: 0.6 })] });
    expect(r.checks.filter((c) => !c.passed && c.severity === "required")).toEqual([]);
    expect(r.passed).toBe(true);
    expect(r.score).toBe(100);
  });
  it("rejects a rotated head with a hint", () => {
    const r = evaluateQuality({ ...base, view: "frontal", faces: [mesh(15)] });
    const yaw = r.checks.find((c) => c.id === "yaw")!;
    expect(yaw.passed).toBe(false);
    expect(yaw.hint).toMatch(/patient's right/);
    expect(r.passed).toBe(false);
  });
  it("asks to move back when too close", () => {
    const r = evaluateQuality({ ...base, view: "frontal", faces: [mesh(0, 0, { h: 0.9 })] });
    expect(r.checks.find((c) => c.id === "distance")!.hint).toBe("Move camera 10 cm backward");
  });
  it("asks to raise chin when head is tilted down", () => {
    const r = evaluateQuality({ ...base, view: "frontal", faces: [mesh(0, -12)] });
    expect(r.checks.find((c) => c.id === "pitch")!.hint).toBe("Raise chin slightly");
  });
  it("rejects a smile in a neutral view", () => {
    const r = evaluateQuality({ ...base, view: "frontal", faces: [mesh()], blendshapes: { ...neutral, mouthSmileLeft: 0.8 } });
    expect(r.checks.find((c) => c.id === "expression")!.passed).toBe(false);
  });
  it("accepts right oblique at +45°", () => {
    const r = evaluateQuality({ ...base, view: "right_oblique", faces: [mesh(45)] });
    expect(r.checks.find((c) => c.id === "yaw")!.passed).toBe(true);
  });
  it("flags low resolution, side shadow and blur", () => {
    const r = evaluateQuality({ ...base, frameW: 640, frameH: 480, view: "frontal", faces: [mesh()], stats: { ...goodStats, leftLuma: 80, rightLuma: 160, sharpness: 5 } });
    for (const id of ["resolution", "shadow", "sharpness"]) expect(r.checks.find((c) => c.id === id)!.passed).toBe(false);
  });
  it("lateral view does not require a face mesh", () => {
    const r = evaluateQuality({ ...base, view: "right_lateral", faces: [] });
    expect(r.passed).toBe(true);
  });
});

describe("image statistics", () => {
  it("uniform image: mean luma and zero sharpness", () => {
    const w = 64, h = 64, data = new Uint8ClampedArray(w * h * 4).fill(100);
    const s = computeImageStats({ data, width: w, height: h }, { x0: 0, y0: 0, x1: w, y1: h });
    expect(s.meanLuma).toBeCloseTo(100, 5);
    expect(s.sharpness).toBeCloseTo(0, 5);
  });
  it("checkerboard is sharp; left/right halves differ when lit unevenly", () => {
    const w = 64, h = 64, data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = (x + y) % 2 ? 200 : 50, i = (y * w + x) * 4;
      const k = x < w / 2 ? 0.5 : 1;
      data[i] = data[i + 1] = data[i + 2] = v * k; data[i + 3] = 255;
    }
    const s = computeImageStats({ data, width: w, height: h }, { x0: 0, y0: 0, x1: w, y1: h });
    expect(s.sharpness).toBeGreaterThan(1000);
    expect(s.rightLuma / s.leftLuma).toBeCloseTo(2, 1);
  });
});
