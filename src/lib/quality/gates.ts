import type { QualityCheck, QualityReport, ViewId } from "../types";

/**
 * Guided-photography quality gates (App Brief: "The photograph is accepted
 * only when ..."). Pure functions so they can be unit-tested; the camera
 * component feeds them with MediaPipe output and pixel statistics.
 *
 * Thresholds are protocol settings (QUALITY_VERSION) and are expected to be
 * tuned during the clinical pilot. They follow the intent of IMI / published
 * aesthetic photo-documentation standards: level head, consistent distance,
 * even lighting, neutral expression.
 */
export const QUALITY_VERSION = "fm-quality-1.0.0";

/** Normalised MediaPipe landmark: x,y in 0..1 of frame; z relative depth in units of frame width. */
export interface NormLm { x: number; y: number; z: number }

export interface ImageStats {
  meanLuma: number; // 0..255 over face box
  leftLuma: number; // image-left half of face box
  rightLuma: number;
  clippedFrac: number; // fraction of face pixels > 250
  darkFrac: number; // fraction < 15
  sharpness: number; // variance of Laplacian on a 256-px-wide grey crop
}

export interface GateInput {
  view: ViewId;
  frameW: number;
  frameH: number;
  faces: NormLm[][]; // all detected faces
  blendshapes?: Record<string, number>;
  stats?: ImageStats;
}

export interface Pose { yaw: number; pitch: number; roll: number }

// Mesh indices used for pose (see landmarks/catalog.ts)
const I = { top: 10, chin: 152, zyR: 234, zyL: 454, enR: 133, enL: 362, prn: 4 };

/**
 * Head pose from 3D landmarks, in degrees.
 * yaw   > 0: face turned toward the PATIENT's left (patient's right cheek toward camera → right oblique/lateral)
 * pitch > 0: chin raised (head tilted back)
 * roll  > 0: patient's left eye lower than right in the image
 * Assumes an un-mirrored image (as stored). z is scaled by frame width per MediaPipe convention.
 */
export function estimatePose(lm: NormLm[], frameW: number, frameH: number): Pose {
  const P = (i: number) => ({ x: lm[i].x * frameW, y: lm[i].y * frameH, z: lm[i].z * frameW });
  const zr = P(I.zyR), zl = P(I.zyL), t = P(I.top), c = P(I.chin), er = P(I.enR), el = P(I.enL);
  const yaw = (Math.atan2(zl.z - zr.z, zl.x - zr.x) * 180) / Math.PI;
  const pitch = (Math.atan2(t.z - c.z, c.y - t.y) * 180) / Math.PI;
  const roll = (Math.atan2(el.y - er.y, el.x - er.x) * 180) / Math.PI;
  return { yaw, pitch, roll };
}

interface ViewTarget {
  yaw?: [number, number]; // allowed range
  pitchTol?: number;
  rollTol?: number;
  faceHeight?: [number, number]; // (top→chin) / frame height
  expression: "neutral" | "smile" | "any";
  meshRequired: boolean;
}

export const VIEW_TARGETS: Record<ViewId, ViewTarget> = {
  frontal: { yaw: [-5, 5], pitchTol: 6, rollTol: 3, faceHeight: [0.45, 0.75], expression: "neutral", meshRequired: true },
  frontal_smile: { yaw: [-5, 5], pitchTol: 6, rollTol: 3, faceHeight: [0.45, 0.75], expression: "smile", meshRequired: true },
  right_oblique: { yaw: [37, 53], pitchTol: 8, rollTol: 4, faceHeight: [0.45, 0.75], expression: "neutral", meshRequired: true },
  left_oblique: { yaw: [-53, -37], pitchTol: 8, rollTol: 4, faceHeight: [0.45, 0.75], expression: "neutral", meshRequired: true },
  // The face mesh is unreliable near 90°: lateral and basal views are checked for exposure/sharpness only,
  // and alignment is confirmed by the operator against the on-screen guide.
  right_lateral: { expression: "any", meshRequired: false },
  left_lateral: { expression: "any", meshRequired: false },
  basal: { expression: "any", meshRequired: false },
  // Henderson 2005 views. Expressions are checked for head position only (the expression itself is the point of the photo).
  right_lateral_smile: { expression: "any", meshRequired: false },
  posterior: { expression: "any", meshRequired: false },
  frontal_pucker: { yaw: [-5, 5], pitchTol: 6, rollTol: 3, faceHeight: [0.45, 0.75], expression: "any", meshRequired: true },
  nose_wrinkle: { yaw: [-5, 5], pitchTol: 6, rollTol: 3, faceHeight: [0.45, 0.75], expression: "any", meshRequired: true },
  eyes_closed_tight: { yaw: [-5, 5], pitchTol: 6, rollTol: 3, faceHeight: [0.45, 0.75], expression: "any", meshRequired: true },
  brow_raised: { yaw: [-5, 5], pitchTol: 6, rollTol: 3, expression: "any", meshRequired: true },
  brow_frown: { yaw: [-5, 5], pitchTol: 6, rollTol: 3, expression: "any", meshRequired: true },
  // Eye close-ups crop the face, so the face model may not find it: checked for exposure and sharpness only.
  eyes_closed: { expression: "any", meshRequired: false },
  eyes_upgaze: { expression: "any", meshRequired: false },
  eyes_squint: { expression: "any", meshRequired: false },
};

/** What the operator lines up by eye where the face model cannot check the position. */
const ALIGN_HINT: Partial<Record<ViewId, string>> = {
  basal: "Nasal tip aligned midway between the medial canthi",
  posterior: "Back of the head square to the camera, both ears seen equally, hair held clear of the ears",
  eyes_closed: "Close-up of both eyes and brows, eyes gently closed, head level",
  eyes_upgaze: "Close-up of both eyes and brows, patient looks up without raising the brows",
  eyes_squint: "Close-up of both eyes and brows, patient squints hard",
};

export function evaluateQuality(inp: GateInput): QualityReport {
  const t = VIEW_TARGETS[inp.view];
  const checks: QualityCheck[] = [];
  const short = Math.min(inp.frameW, inp.frameH);
  checks.push({ id: "resolution", label: "Image resolution", passed: short >= 720, value: short, target: "short side ≥ 720 px", hint: short < 720 ? "Use the rear camera or a higher resolution" : undefined, severity: "required" });
  checks.push({ id: "resolution_hd", label: "Recommended resolution", passed: short >= 1080, value: short, target: "≥ 1080 px", severity: "advisory" });

  let pose: Pose | undefined;
  if (t.meshRequired) {
    checks.push({ id: "one_face", label: "Exactly one face", passed: inp.faces.length === 1, value: inp.faces.length, hint: inp.faces.length === 0 ? "No face detected – check framing and lighting" : inp.faces.length > 1 ? "Only the patient should be in frame" : undefined, severity: "required" });
  }
  const lm = inp.faces[0];
  if (lm && (t.meshRequired || inp.faces.length === 1)) {
    pose = estimatePose(lm, inp.frameW, inp.frameH);
    const xs = lm.map((p) => p.x), ys = lm.map((p) => p.y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const dx = cx - 0.5, dy = cy - 0.5;
    checks.push({ id: "centred", label: "Face centred", passed: Math.abs(dx) <= 0.08 && Math.abs(dy) <= 0.08,
      value: Math.round(Math.hypot(dx, dy) * 100), target: "within 8% of centre",
      // Facing the camera, the image's right is the patient's left. Naming the patient's side reads the same
      // for an operator behind the rear camera and for a mirrored (selfie) preview.
      hint: Math.abs(dx) > 0.08 ? (inp.view.includes("lateral") ? (dx > 0 ? "Move camera slightly right" : "Move camera slightly left") : `Move camera slightly toward the patient's ${dx > 0 ? "left" : "right"}`) : Math.abs(dy) > 0.08 ? (dy > 0 ? "Move camera slightly down" : "Move camera slightly up") : undefined,
      severity: t.meshRequired ? "required" : "advisory" });
    if (t.faceHeight) {
      const fh = (lm[I.chin].y - lm[I.top].y);
      const [lo, hi] = t.faceHeight;
      checks.push({ id: "distance", label: "Camera distance", passed: fh >= lo && fh <= hi, value: Math.round(fh * 100), target: `face fills ${lo * 100}–${hi * 100}% of frame height`,
        hint: fh < lo ? "Move camera closer (about 10 cm)" : fh > hi ? "Move camera 10 cm backward" : undefined, severity: "required" });
    }
    if (t.yaw) {
      const [lo, hi] = t.yaw;
      checks.push({ id: "yaw", label: "Head rotation", passed: pose.yaw >= lo && pose.yaw <= hi, value: round1(pose.yaw), target: `${lo}° to ${hi}°`,
        hint: pose.yaw < lo ? "Turn head slightly toward the patient's left" : pose.yaw > hi ? "Turn head slightly toward the patient's right" : undefined, severity: "required" });
    }
    if (t.pitchTol !== undefined) {
      checks.push({ id: "pitch", label: "Head tilt (Frankfort horizontal approx.)", passed: Math.abs(pose.pitch) <= t.pitchTol, value: round1(pose.pitch), target: `±${t.pitchTol}°`,
        hint: pose.pitch > t.pitchTol ? "Lower chin slightly" : pose.pitch < -t.pitchTol ? "Raise chin slightly" : undefined, severity: "required" });
    }
    if (t.rollTol !== undefined) {
      checks.push({ id: "roll", label: "Head level (no side tilt)", passed: Math.abs(pose.roll) <= t.rollTol, value: round1(pose.roll), target: `±${t.rollTol}°`,
        hint: Math.abs(pose.roll) > t.rollTol ? "Keep head level – eyes on a horizontal line" : undefined, severity: "required" });
    }
  }

  const b = inp.blendshapes;
  if (b && t.expression !== "any") {
    const smile = Math.max(b.mouthSmileLeft ?? 0, b.mouthSmileRight ?? 0);
    const jaw = b.jawOpen ?? 0;
    const blink = Math.max(b.eyeBlinkLeft ?? 0, b.eyeBlinkRight ?? 0);
    if (t.expression === "neutral") {
      checks.push({ id: "expression", label: "Neutral expression", passed: smile < 0.35 && jaw < 0.25, value: round2(Math.max(smile, jaw)), hint: smile >= 0.35 ? "Neutral expression – relax the smile" : jaw >= 0.25 ? "Close lips gently" : undefined, severity: "required" });
    } else {
      checks.push({ id: "expression", label: "Smile", passed: smile >= 0.4, value: round2(smile), hint: smile < 0.4 ? "Smile" : undefined, severity: "required" });
    }
    checks.push({ id: "eyes_open", label: "Eyes open, primary gaze", passed: blink < 0.5, value: round2(blink), hint: blink >= 0.5 ? "Eyes open, look at the lens" : undefined, severity: "required" });
  }

  const s = inp.stats;
  if (s) {
    checks.push({ id: "exposure", label: "Lighting level", passed: s.meanLuma >= 70 && s.meanLuma <= 200 && s.clippedFrac < 0.05 && s.darkFrac < 0.1,
      value: Math.round(s.meanLuma), target: "mean 70–200, <5% clipped",
      hint: s.meanLuma < 70 || s.darkFrac >= 0.1 ? "Increase lighting" : s.meanLuma > 200 || s.clippedFrac >= 0.05 ? "Reduce glare / lighting" : undefined, severity: "required" });
    const ratio = Math.max(s.leftLuma, s.rightLuma) / Math.max(1, Math.min(s.leftLuma, s.rightLuma));
    checks.push({ id: "shadow", label: "No major side shadow", passed: inp.view.includes("lateral") || inp.view.includes("oblique") ? true : ratio <= 1.3,
      value: round2(ratio), target: "L/R brightness ratio ≤ 1.30", hint: ratio > 1.3 ? "Even out lighting on both sides of the face" : undefined, severity: "required" });
    checks.push({ id: "sharpness", label: "Image sharp (no blur)", passed: s.sharpness >= 40, value: Math.round(s.sharpness), target: "Laplacian variance ≥ 40", hint: s.sharpness < 40 ? "Hold the camera still / refocus" : undefined, severity: "required" });
  }

  if (!t.meshRequired) {
    checks.push({ id: "operator_alignment", label: "Operator confirms view alignment against the guide", passed: true, severity: "advisory", hint: ALIGN_HINT[inp.view] ?? "Frankfort horizontal level; full profile, no other-side eyelashes visible" });
  }
  checks.push({ id: "operator_checklist", label: "Hair clipped back off the forehead and both ears; glasses and jewellery off; plain gown, no collar", passed: true, severity: "advisory" });

  const required = checks.filter((c) => c.severity === "required");
  const passed = required.every((c) => c.passed);
  const score = required.length ? Math.round((100 * required.filter((c) => c.passed).length) / required.length) : 0;
  return { view: inp.view, checks, passed, score, pose, evaluatedAt: new Date().toISOString(), version: QUALITY_VERSION };
}

/** Pixel statistics for a face box in an RGBA buffer (ImageData-compatible). */
export function computeImageStats(
  img: { data: Uint8ClampedArray | number[]; width: number; height: number },
  box: { x0: number; y0: number; x1: number; y1: number },
): ImageStats {
  const x0 = Math.max(0, Math.floor(box.x0)), y0 = Math.max(0, Math.floor(box.y0));
  const x1 = Math.min(img.width, Math.ceil(box.x1)), y1 = Math.min(img.height, Math.ceil(box.y1));
  const w = x1 - x0, h = y1 - y0;
  if (w < 3 || h < 3) return { meanLuma: 0, leftLuma: 0, rightLuma: 0, clippedFrac: 0, darkFrac: 1, sharpness: 0 };
  // downsample to ≤256 px wide grey for sharpness
  const step = Math.max(1, Math.floor(w / 256));
  const gw = Math.floor(w / step), gh = Math.floor(h / step);
  const grey = new Float32Array(gw * gh);
  let sum = 0, sumL = 0, sumR = 0, nL = 0, nR = 0, clipped = 0, dark = 0;
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const x = x0 + gx * step, y = y0 + gy * step;
      const i = (y * img.width + x) * 4;
      const l = 0.299 * img.data[i] + 0.587 * img.data[i + 1] + 0.114 * img.data[i + 2];
      grey[gy * gw + gx] = l;
      sum += l;
      if (gx < gw / 2) { sumL += l; nL++; } else { sumR += l; nR++; }
      if (l > 250) clipped++;
      if (l < 15) dark++;
    }
  }
  const n = gw * gh;
  let lapSum = 0, lapSq = 0, m = 0;
  for (let y = 1; y < gh - 1; y++) {
    for (let x = 1; x < gw - 1; x++) {
      const c = grey[y * gw + x];
      const lap = grey[(y - 1) * gw + x] + grey[(y + 1) * gw + x] + grey[y * gw + x - 1] + grey[y * gw + x + 1] - 4 * c;
      lapSum += lap; lapSq += lap * lap; m++;
    }
  }
  const lapMean = m ? lapSum / m : 0;
  return {
    meanLuma: sum / n, leftLuma: nL ? sumL / nL : 0, rightLuma: nR ? sumR / nR : 0,
    clippedFrac: clipped / n, darkFrac: dark / n, sharpness: m ? lapSq / m - lapMean * lapMean : 0,
  };
}

const round1 = (v: number) => Math.round(v * 10) / 10;
const round2 = (v: number) => Math.round(v * 100) / 100;
