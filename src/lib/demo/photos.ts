import { DEMO_SIZE, type DemoView } from "./landmarks";

/** Draw a labelled demo photograph onto a canvas. Used when no patient photo is loaded. */
export function drawDemoPhoto(canvas: HTMLCanvasElement, view: DemoView): void {
  const { width, height } = DEMO_SIZE;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#1a1628";
  ctx.fillRect(0, 0, width, height);

  switch (view) {
    case "frontal":
      drawFrontal(ctx, width, height);
      break;
    case "profile_right":
      drawProfile(ctx, width, height, 1);
      break;
    case "profile_left":
      drawProfile(ctx, width, height, -1);
      break;
    case "basal":
      drawBasal(ctx, width, height);
      break;
    default: {
      const neverView: never = view;
      throw new Error(String(neverView));
    }
  }

  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = "600 16px sans-serif";
  ctx.fillText("FaceMetrics Clinical · demo model", 18, height - 22);
}

export function demoPhotoDataUrl(view: DemoView): string {
  const canvas = document.createElement("canvas");
  drawDemoPhoto(canvas, view);
  return canvas.toDataURL("image/png");
}

function drawFrontal(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const cx = w / 2;
  ctx.fillStyle = "#c4a48a";
  ctx.beginPath();
  ctx.ellipse(cx, h * 0.48, w * 0.30, h * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#b08970";
  ctx.beginPath();
  ctx.ellipse(cx, h * 0.50, w * 0.27, h * 0.33, 0, 0, Math.PI * 2);
  ctx.fill();
  // brows
  ctx.strokeStyle = "#5a3d32";
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(w * 0.33, h * 0.32); ctx.quadraticCurveTo(w * 0.38, h * 0.30, w * 0.44, h * 0.325); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.67, h * 0.32); ctx.quadraticCurveTo(w * 0.62, h * 0.30, w * 0.56, h * 0.325); ctx.stroke();
  // eyes
  eye(ctx, w * 0.38, h * 0.36);
  eye(ctx, w * 0.62, h * 0.36);
  // nose
  ctx.fillStyle = "#a67c64";
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.34);
  ctx.quadraticCurveTo(cx + 8, h * 0.46, cx + w * 0.07, h * 0.52);
  ctx.quadraticCurveTo(cx, h * 0.56, cx - w * 0.07, h * 0.52);
  ctx.quadraticCurveTo(cx - 8, h * 0.46, cx, h * 0.34);
  ctx.fill();
  ctx.fillStyle = "#6b4038";
  ctx.beginPath(); ctx.ellipse(cx - w * 0.028, h * 0.545, 10, 6, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + w * 0.028, h * 0.545, 10, 6, -0.2, 0, Math.PI * 2); ctx.fill();
  // lips
  ctx.fillStyle = "#a85a62";
  ctx.beginPath();
  ctx.ellipse(cx, h * 0.66, w * 0.09, h * 0.028, 0, 0, Math.PI * 2);
  ctx.fill();
}

function eye(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = "#f4efe8";
  ctx.beginPath(); ctx.ellipse(x, y, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3d2a22";
  ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
}

function drawProfile(ctx: CanvasRenderingContext2D, w: number, h: number, dir: 1 | -1) {
  ctx.save();
  if (dir < 0) { ctx.translate(w, 0); ctx.scale(-1, 1); }
  ctx.fillStyle = "#c4a48a";
  ctx.beginPath();
  ctx.moveTo(w * 0.38, h * 0.16);
  ctx.quadraticCurveTo(w * 0.62, h * 0.18, w * 0.58, h * 0.30);
  ctx.quadraticCurveTo(w * 0.52, h * 0.33, w * 0.56, h * 0.38);
  ctx.quadraticCurveTo(w * 0.72, h * 0.48, w * 0.70, h * 0.52);
  ctx.quadraticCurveTo(w * 0.62, h * 0.56, w * 0.58, h * 0.58);
  ctx.quadraticCurveTo(w * 0.62, h * 0.64, w * 0.58, h * 0.68);
  ctx.quadraticCurveTo(w * 0.56, h * 0.78, w * 0.50, h * 0.84);
  ctx.quadraticCurveTo(w * 0.36, h * 0.86, w * 0.32, h * 0.70);
  ctx.quadraticCurveTo(w * 0.28, h * 0.48, w * 0.34, h * 0.28);
  ctx.closePath();
  ctx.fill();
  eye(ctx, w * 0.46, h * 0.36);
  ctx.fillStyle = "#a85a62";
  ctx.beginPath(); ctx.ellipse(w * 0.59, h * 0.66, 16, 10, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBasal(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#c4a48a";
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.48, w * 0.28, h * 0.30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#b08970";
  ctx.beginPath();
  ctx.moveTo(w * 0.50, h * 0.26);
  ctx.quadraticCurveTo(w * 0.68, h * 0.40, w * 0.66, h * 0.50);
  ctx.quadraticCurveTo(w * 0.50, h * 0.58, w * 0.34, h * 0.50);
  ctx.quadraticCurveTo(w * 0.32, h * 0.40, w * 0.50, h * 0.26);
  ctx.fill();
  // slightly asymmetric demo nostrils so the airway metrics are non-trivial
  ctx.fillStyle = "#3a2420";
  ctx.beginPath(); ctx.ellipse(w * 0.43, h * 0.44, 28, 38, 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(w * 0.575, h * 0.445, 22, 34, -0.1, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#8a6454";
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(w * 0.50, h * 0.30); ctx.lineTo(w * 0.505, h * 0.52); ctx.stroke();
}
