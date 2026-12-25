/**
 * 2D landmark-guided mesh warp for visual counselling.
 * Slider values are fractions of face height (about -0.08 to 0.08). This is a
 * drawing aid, not a prediction of surgical change.
 */

export interface WarpSliders {
  noseBridge: number;
  noseTip: number;
  alarWidth: number;
  chinProjection: number;
  chinHeight: number;
  upperLip: number;
  lowerLip: number;
  brow: number;
  forehead: number;
  jawline: number;
}

export const ZERO_SLIDERS: WarpSliders = {
  noseBridge: 0, noseTip: 0, alarWidth: 0, chinProjection: 0, chinHeight: 0,
  upperLip: 0, lowerLip: 0, brow: 0, forehead: 0, jawline: 0,
};

export const SIM_PRESETS: { id: string; label: string; sliders: Partial<WarpSliders> }[] = [
  { id: "reset", label: "Reset", sliders: {} },
  { id: "refine-tip", label: "Refine tip", sliders: { noseTip: -0.025, alarWidth: -0.015 } },
  { id: "project-chin", label: "Project chin", sliders: { chinProjection: 0.03, chinHeight: 0.01 } },
  { id: "lip-balance", label: "Lip balance", sliders: { upperLip: 0.012, lowerLip: 0.01 } },
  { id: "soften-jaw", label: "Soften jaw", sliders: { jawline: -0.02 } },
];

export interface MeshPoint { x: number; y: number }

/** MediaPipe indices used as control points. */
const IDX = {
  nasion: 168, bridge: 6, tip: 1, subnasale: 2,
  alarR: 129, alarL: 358,
  chin: 152, menton: 175,
  upperLip: 13, lowerLip: 14, mouthR: 61, mouthL: 291,
  browR: 105, browL: 334, forehead: 10,
  jawR: 172, jawL: 397, gonionR: 58, gonionL: 288,
};

function faceHeight(mesh: MeshPoint[]): number {
  const ys = mesh.map((p) => p.y);
  return Math.max(1, Math.max(...ys) - Math.min(...ys));
}

function move(pts: MeshPoint[], i: number, dx: number, dy: number, mesh: MeshPoint[]) {
  if (!mesh[i] || !pts[i]) return;
  pts[i] = { x: mesh[i].x + dx, y: mesh[i].y + dy };
}

/** Apply slider offsets to a copy of the mesh. Coordinates stay in the same pixel space. */
export function warpMesh(mesh: MeshPoint[], sliders: WarpSliders): MeshPoint[] {
  const pts = mesh.map((p) => ({ x: p.x, y: p.y }));
  const h = faceHeight(mesh);
  const n = (v: number) => v * h;
  move(pts, IDX.bridge, 0, n(sliders.noseBridge) * 0.15, mesh);
  move(pts, IDX.nasion, 0, n(sliders.noseBridge) * 0.08, mesh);
  move(pts, IDX.tip, n(sliders.noseTip) * 0.15, n(sliders.noseTip), mesh);
  move(pts, IDX.alarR, -n(sliders.alarWidth), 0, mesh);
  move(pts, IDX.alarL, n(sliders.alarWidth), 0, mesh);
  move(pts, IDX.chin, n(sliders.chinProjection) * 0.2, n(sliders.chinHeight), mesh);
  move(pts, IDX.menton, n(sliders.chinProjection) * 0.15, n(sliders.chinHeight), mesh);
  move(pts, IDX.upperLip, 0, -n(sliders.upperLip), mesh);
  move(pts, IDX.lowerLip, 0, n(sliders.lowerLip), mesh);
  move(pts, IDX.browR, 0, -n(sliders.brow), mesh);
  move(pts, IDX.browL, 0, -n(sliders.brow), mesh);
  move(pts, IDX.forehead, 0, -n(sliders.forehead), mesh);
  move(pts, IDX.jawR, -n(sliders.jawline), n(sliders.jawline) * 0.2, mesh);
  move(pts, IDX.jawL, n(sliders.jawline), n(sliders.jawline) * 0.2, mesh);
  move(pts, IDX.gonionR, -n(sliders.jawline) * 0.7, 0, mesh);
  move(pts, IDX.gonionL, n(sliders.jawline) * 0.7, 0, mesh);
  return pts;
}

export interface ApproxMeasures {
  nasalLengthPx: number;
  alarWidthPx: number;
  mouthWidthPx: number;
  lowerFacePx: number;
}

export function approxMeasures(mesh: MeshPoint[]): ApproxMeasures | null {
  if (mesh.length < 400) return null;
  const d = (a: number, b: number) => Math.hypot(mesh[a].x - mesh[b].x, mesh[a].y - mesh[b].y);
  return {
    nasalLengthPx: d(IDX.nasion, IDX.subnasale),
    alarWidthPx: d(IDX.alarR, IDX.alarL),
    mouthWidthPx: d(IDX.mouthR, IDX.mouthL),
    lowerFacePx: d(IDX.subnasale, IDX.chin),
  };
}

/** Inverse-distance warp of source pixels from original mesh to warped mesh. */
export function warpImageData(src: ImageData, from: MeshPoint[], to: MeshPoint[]): ImageData {
  const { width: W, height: H } = src;
  const out = new ImageData(W, H);
  const n = Math.min(from.length, to.length);
  const step = 2;
  for (let y = 0; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      let wx = 0, wy = 0, wsum = 0;
      for (let i = 0; i < n; i += 3) {
        const dx = x - to[i].x, dy = y - to[i].y;
        const d2 = dx * dx + dy * dy + 25;
        const w = 1 / d2;
        wx += (from[i].x - to[i].x) * w;
        wy += (from[i].y - to[i].y) * w;
        wsum += w;
      }
      const sx = Math.max(0, Math.min(W - 1, Math.round(x + wx / wsum)));
      const sy = Math.max(0, Math.min(H - 1, Math.round(y + wy / wsum)));
      for (let oy = 0; oy < step && y + oy < H; oy++) {
        for (let ox = 0; ox < step && x + ox < W; ox++) {
          const di = ((y + oy) * W + (x + ox)) * 4;
          const si = (sy * W + sx) * 4;
          out.data[di] = src.data[si];
          out.data[di + 1] = src.data[si + 1];
          out.data[di + 2] = src.data[si + 2];
          out.data[di + 3] = 255;
        }
      }
    }
  }
  return out;
}
