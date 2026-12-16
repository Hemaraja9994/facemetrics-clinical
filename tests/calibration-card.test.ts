import { describe, expect, it } from "vitest";
import { CARD, detectCard } from "@/lib/calibration/card";

/** Draws a photo-like RGBA image: mid-grey background, a skin-tone face, and the card at a given scale and rotation. */
function scene(w: number, h: number, pxPerMm: number, angleDeg: number, ox: number, oy: number, opts: { noise?: number; stretchY?: number; distractor?: boolean } = {}) {
  const img = new Uint8ClampedArray(w * h * 4);
  const a = (angleDeg * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  const sy = opts.stretchY ?? 1;
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const markers = [[0, 0], [CARD.edgeXMm, 0], [0, CARD.edgeYMm]].map(([mx, my]) => ({ x: ox + (mx * cos - my * sy * sin) * pxPerMm, y: oy + (mx * sin + my * sy * cos) * pxPerMm }));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 120;
    if (Math.hypot((x - w * 0.6) / 1.0, (y - h * 0.45) / 1.3) < w * 0.22) v = 170; // face
    // card paper: a rectangle in card coordinates from (-10,-10) to (60,40) mm
    const dx = (x - ox) / pxPerMm, dy = (y - oy) / pxPerMm;
    const u = dx * cos + dy * sin, vv = (-dx * sin + dy * cos) / sy;
    if (u > -10 && u < 60 && vv > -10 && vv < 40) v = 235;
    for (const m of markers) {
      const r = Math.hypot(x - m.x, y - m.y) / pxPerMm;
      if (r <= CARD.dotRadiusMm || (r >= CARD.ringInnerRadiusMm && r <= CARD.outerRadiusMm)) v = 25;
    }
    if (opts.distractor && Math.hypot(x - w * 0.6, y - h * 0.3) < 6 * pxPerMm) v = 30; // a dark filled disc, e.g. a pupil or button
    if (opts.noise) v += (rnd() - 0.5) * opts.noise;
    const i = (y * w + x) * 4;
    img[i] = img[i + 1] = img[i + 2] = Math.max(0, Math.min(255, v)); img[i + 3] = 255;
  }
  return { img, markers };
}

describe("calibration card detection", () => {
  it("finds the card square to the camera and gives the scale", () => {
    const { img, markers } = scene(640, 480, 4, 0, 60, 300);
    const d = detectCard(img, 640, 480)!;
    expect(d).not.toBeNull();
    expect(d.mmPerPx).toBeCloseTo(0.25, 2);
    expect(Math.hypot(d.corner.x - markers[0].x, d.corner.y - markers[0].y)).toBeLessThan(1.5);
    expect(d.tilted).toBe(false);
  });
  it("copes with rotation, noise and a dark round distractor", () => {
    const { img } = scene(800, 600, 5, 17, 120, 320, { noise: 30, distractor: true });
    const d = detectCard(img, 800, 600)!;
    expect(d).not.toBeNull();
    expect(Math.abs(d.mmPerPx - 0.2) / 0.2).toBeLessThan(0.02);
  });
  it("warns when the card is tilted away from the camera", () => {
    const { img } = scene(640, 480, 4, 0, 60, 300, { stretchY: 0.88 });
    const d = detectCard(img, 640, 480)!;
    expect(d.tilted).toBe(true);
    expect(d.tiltPct).toBeGreaterThan(5);
  });
  it("scans large photos at reduced size and returns full-size coordinates", () => {
    const { img, markers } = scene(2400, 1600, 12, 5, 300, 1000);
    const d = detectCard(img, 2400, 1600, 800)!;
    expect(d).not.toBeNull();
    expect(Math.abs(d.mmPerPx - 1 / 12) / (1 / 12)).toBeLessThan(0.03);
    expect(Math.hypot(d.xMarker.x - markers[1].x, d.xMarker.y - markers[1].y)).toBeLessThan(6);
  });
  it("finds nothing when there is no card", () => {
    const { img } = scene(400, 300, 3, 0, -1000, -1000, { distractor: true });
    expect(detectCard(img, 400, 300)).toBeNull();
  });
});
