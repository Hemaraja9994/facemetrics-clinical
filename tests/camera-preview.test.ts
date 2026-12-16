import { describe, expect, it } from "vitest";
import { evaluateQuality } from "@/lib/quality/gates";
import { isChunkLoadError } from "@/lib/client/newVersion";

const stats = { meanLuma: 140, leftLuma: 138, rightLuma: 142, clippedFrac: 0.01, darkFrac: 0.01, sharpness: 120 };
const neutral = { mouthSmileLeft: 0.05, mouthSmileRight: 0.05, jawOpen: 0.02, eyeBlinkLeft: 0.1, eyeBlinkRight: 0.1 };
/** A flat 478-point face box centred at (cx, 0.5), as stored (un-mirrored). */
const face = (cx: number) => Array.from({ length: 478 }, (_, i) => ({ x: cx + ((i % 2) - 0.5) * 0.3, y: 0.2 + (i / 477) * 0.6, z: 0 }));

describe("centring hint names the patient's side", () => {
  const base = { frameW: 1920, frameH: 1080, blendshapes: neutral, stats };
  it("face on the image's right (the patient's left) asks to move toward the patient's left", () => {
    const hint = evaluateQuality({ ...base, view: "frontal", faces: [face(0.7)] }).checks.find((c) => c.id === "centred")!.hint;
    expect(hint).toBe("Move camera slightly toward the patient's left");
  });
  it("face on the image's left asks to move toward the patient's right", () => {
    const hint = evaluateQuality({ ...base, view: "frontal", faces: [face(0.3)] }).checks.find((c) => c.id === "centred")!.hint;
    expect(hint).toBe("Move camera slightly toward the patient's right");
  });
});

describe("stale code after an update", () => {
  it("recognises the browsers' chunk and module load errors", () => {
    expect(isChunkLoadError(new Error("Failed to load chunk /_next/static/chunks/2ov5ne4tqpfdz.js from module 26368"))).toBe(true);
    expect(isChunkLoadError(Object.assign(new Error("Loading chunk 123 failed."), { name: "ChunkLoadError" }))).toBe(true);
    expect(isChunkLoadError(new TypeError("Failed to fetch dynamically imported module: https://x/_next/a.js"))).toBe(true);
    expect(isChunkLoadError(new TypeError("Importing a module script failed."))).toBe(true);
  });
  it("leaves other errors alone", () => {
    expect(isChunkLoadError(new Error("Permission denied"))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });
});
