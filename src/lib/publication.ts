import type { Point } from "@/lib/types";

/** A black bar over the eyes: centre, length along the eye line, thickness, and angle in radians. */
export interface EyeBar { cx: number; cy: number; w: number; h: number; angle: number }

type Named = Point & { id: string };

/**
 * Places the bar from the eye landmarks of a frontal or oblique photo.
 * It runs along the line through both outer eye corners (or pupils when a corner is missing),
 * reaches 25% past each corner, and is at least 1.6 times the height of the eye opening.
 * Returns null when fewer than two eye points are known, as in a lateral view.
 */
export function eyeBarFromLandmarks(lms: Named[]): EyeBar | null {
  const at = (id: string) => lms.find((l) => l.id === id);
  const pairs: [string, string][] = [["ex_R", "ex_L"], ["pupil_R", "pupil_L"], ["en_R", "en_L"]];
  let a: Point | undefined, b: Point | undefined, kind = "";
  for (const [r, l] of pairs) { a = at(r); b = at(l); if (a && b) { kind = r; break; } }
  if (!a || !b) return null;
  const dx = b.x - a.x, dy = b.y - a.y;
  const span = Math.hypot(dx, dy);
  if (span < 4) return null;
  const angle = Math.atan2(dy, dx);
  // How far the measured pair sits from the full outer-corner width.
  const reach = kind === "ex_R" ? 1.5 : kind === "pupil_R" ? 2.2 : 3.4;
  const openings = (["R", "L"] as const).map((s) => { const u = at(`ulm_${s}`), d = at(`llm_${s}`); return u && d ? Math.hypot(u.x - d.x, u.y - d.y) : 0; });
  const opening = Math.max(...openings);
  const outer = span * reach;
  const h = Math.max(opening * 1.6, outer * 0.16);
  return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, w: outer, h, angle };
}

/** A starting bar for photos without eye points: across the upper third, centred. */
export function defaultEyeBar(width: number, height: number): EyeBar {
  return { cx: width / 2, cy: height * 0.4, w: width * 0.5, h: height * 0.08, angle: 0 };
}

/** A file name that carries nothing about the patient. */
export function anonymousFileName(rand: () => number = Math.random): string {
  const s = Array.from({ length: 8 }, () => "abcdefghjkmnpqrstuvwxyz23456789"[Math.floor(rand() * 31)]).join("");
  return `figure-${s}.jpg`;
}
