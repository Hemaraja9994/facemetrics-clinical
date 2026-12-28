import type { MeshXY } from "@/lib/scanner/mesh";

export type DemoView = "frontal" | "profile_right" | "profile_left" | "basal";

export const DEMO_SIZE = { width: 720, height: 900 };

/**
 * Schematic demo meshes so the scanner can run without a patient photo.
 * Coordinates match the canvas drawings in `renderDemoPhoto`.
 */
export function demoMesh(view: DemoView, width = DEMO_SIZE.width, height = DEMO_SIZE.height): MeshXY[] {
  const mesh: MeshXY[] = Array.from({ length: 478 }, () => ({ x: width / 2, y: height / 2 }));
  const set = (i: number, x: number, y: number) => { mesh[i] = { x: x * width, y: y * height }; };

  switch (view) {
    case "frontal":
      placeFrontal(set);
      break;
    case "profile_right":
      placeProfile(set, 1);
      break;
    case "profile_left":
      placeProfile(set, -1);
      break;
    case "basal":
      placeBasal(set);
      break;
    default: {
      const neverView: never = view;
      return neverView;
    }
  }
  return mesh;
}

function placeFrontal(set: (i: number, x: number, y: number) => void) {
  set(10, 0.50, 0.16);
  set(9, 0.50, 0.28);
  set(168, 0.50, 0.34);
  set(6, 0.50, 0.40);
  set(1, 0.50, 0.50);
  set(4, 0.50, 0.51);
  set(94, 0.50, 0.545);
  set(2, 0.50, 0.575);
  set(0, 0.50, 0.63);
  set(13, 0.50, 0.655);
  set(14, 0.50, 0.668);
  set(17, 0.50, 0.70);
  set(199, 0.50, 0.78);
  set(152, 0.50, 0.84);
  set(133, 0.42, 0.36);
  set(362, 0.58, 0.36);
  set(33, 0.33, 0.36);
  set(263, 0.67, 0.36);
  set(468, 0.38, 0.36);
  set(473, 0.62, 0.36);
  set(129, 0.43, 0.52);
  set(358, 0.57, 0.52);
  set(64, 0.445, 0.555);
  set(294, 0.555, 0.555);
  set(98, 0.47, 0.545);
  set(327, 0.53, 0.545);
  set(234, 0.22, 0.42);
  set(454, 0.78, 0.42);
  set(172, 0.28, 0.68);
  set(397, 0.72, 0.68);
  set(61, 0.40, 0.66);
  set(291, 0.60, 0.66);
  const oval: [number, number, number][] = [
    [10, 0.50, 0.16], [338, 0.60, 0.17], [297, 0.68, 0.20], [332, 0.74, 0.26], [284, 0.78, 0.33],
    [251, 0.80, 0.40], [389, 0.80, 0.48], [356, 0.78, 0.56], [454, 0.78, 0.42], [323, 0.74, 0.64],
    [361, 0.70, 0.70], [288, 0.66, 0.76], [397, 0.72, 0.68], [365, 0.62, 0.80], [379, 0.58, 0.82],
    [378, 0.54, 0.835], [400, 0.52, 0.84], [377, 0.50, 0.845], [152, 0.50, 0.84], [148, 0.46, 0.835],
    [176, 0.42, 0.82], [149, 0.38, 0.80], [150, 0.34, 0.76], [136, 0.30, 0.70], [172, 0.28, 0.68],
    [58, 0.26, 0.64], [132, 0.22, 0.56], [93, 0.20, 0.48], [234, 0.22, 0.42], [127, 0.20, 0.40],
    [162, 0.22, 0.33], [21, 0.26, 0.26], [54, 0.32, 0.20], [103, 0.40, 0.17], [67, 0.45, 0.16], [109, 0.48, 0.16],
  ];
  for (const [i, x, y] of oval) set(i, x, y);
}

function placeProfile(set: (i: number, x: number, y: number) => void, dir: 1 | -1) {
  const x = (v: number) => 0.50 + dir * (v - 0.50);
  set(10, x(0.42), 0.16);
  set(9, x(0.46), 0.28);
  set(168, x(0.50), 0.34);
  set(6, x(0.56), 0.40);
  set(1, x(0.68), 0.50);
  set(4, x(0.70), 0.51);
  set(94, x(0.64), 0.545);
  set(2, x(0.58), 0.575);
  set(0, x(0.60), 0.63);
  set(13, x(0.58), 0.655);
  set(14, x(0.575), 0.668);
  set(17, x(0.59), 0.70);
  set(199, x(0.56), 0.78);
  set(152, x(0.50), 0.84);
  set(133, x(0.48), 0.36);
  set(362, x(0.50), 0.36);
  set(33, x(0.44), 0.36);
  set(263, x(0.52), 0.36);
  set(468, x(0.46), 0.36);
  set(473, x(0.50), 0.36);
  set(129, x(0.62), 0.53);
  set(358, x(0.62), 0.53);
  set(234, x(0.36), 0.42);
  set(454, x(0.36), 0.42);
}

function placeBasal(set: (i: number, x: number, y: number) => void) {
  set(4, 0.50, 0.28);
  set(1, 0.50, 0.30);
  set(94, 0.50, 0.42);
  set(2, 0.50, 0.52);
  set(129, 0.34, 0.46);
  set(358, 0.66, 0.46);
  set(98, 0.44, 0.44);
  set(327, 0.56, 0.44);
  set(64, 0.38, 0.54);
  set(294, 0.62, 0.54);
}
