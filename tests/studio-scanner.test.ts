import { describe, expect, it } from "vitest";
import { cameraSnapPosition, spotlightPosition, viewModeLabel } from "@/lib/studio3d/camera";
import { curvatureColor, vertexCurvature } from "@/lib/studio3d/curvature";
import { airwayMetrics, ellipseContour, polygonArea } from "@/lib/scanner/airway";
import { buildGuidelines } from "@/lib/scanner/guidelines";
import { buildAnatomyLayer } from "@/lib/scanner/anatomy";
import { buildProfileContours, mirrorX } from "@/lib/scanner/profile";
import { demoMesh } from "@/lib/demo/landmarks";
import { demoBasalContours } from "@/lib/demo/airway";

describe("3D studio camera and lighting", () => {
  it("places frontal and reset cameras on +z", () => {
    expect(cameraSnapPosition("frontal")).toEqual({ x: 0, y: 0, z: 4.6 });
    expect(cameraSnapPosition("reset").z).toBe(4.6);
  });

  it("puts left and right profiles on opposite x sides", () => {
    expect(cameraSnapPosition("left_profile").x).toBeGreaterThan(0);
    expect(cameraSnapPosition("right_profile").x).toBeLessThan(0);
  });

  it("looks up for basal and down for top-down", () => {
    expect(cameraSnapPosition("basal").y).toBeLessThan(0);
    expect(cameraSnapPosition("top").y).toBeGreaterThan(0);
  });

  it("maps spotlight sliders onto a light in front of the face", () => {
    const mid = spotlightPosition(0, 0);
    expect(mid.z).toBeGreaterThan(0);
    expect(spotlightPosition(1, 0).x).toBeGreaterThan(spotlightPosition(-1, 0).x);
    expect(spotlightPosition(0, 1).y).toBeGreaterThan(spotlightPosition(0, -1).y);
  });

  it("labels each view mode", () => {
    expect(viewModeLabel("texture")).toMatch(/Photorealistic/);
    expect(viewModeLabel("clay")).toMatch(/Clay/);
    expect(viewModeLabel("topography")).toMatch(/Topography/);
  });
});

describe("topography curvature", () => {
  it("marks a depressed centre vertex as positive curvature", () => {
    // Square pyramid pointing toward -z (a pit when the outward normal is +z).
    const positions = [
      -1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0, 0, 0, -0.4,
    ];
    const indices = [0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4];
    const normals = [
      0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1,
    ];
    const c = vertexCurvature(positions, indices, normals);
    expect(c[4]).toBeGreaterThan(0);
  });

  it("returns warmer colours for prominences than for depressions", () => {
    const pit = curvatureColor(0.2);
    const bump = curvatureColor(-0.2);
    expect(bump[0]).toBeGreaterThan(pit[0]);
  });
});

describe("surgical scanner geometry", () => {
  it("builds frontal guidelines from the demo mesh", () => {
    const g = buildGuidelines(demoMesh("frontal"), 720, 900);
    expect(g.midline).not.toBeNull();
    expect(Math.abs(g.midline![0].x - g.midline![1].x)).toBeLessThan(8);
    expect(g.interpupillary).not.toBeNull();
    expect(g.stomion).not.toBeNull();
    expect(g.callouts.map((c) => c.id)).toEqual(expect.arrayContaining(["interalar", "tip", "hump"]));
  });

  it("builds an anatomy teaching layer from the demo mesh", () => {
    const layer = buildAnatomyLayer(demoMesh("frontal"));
    expect(layer?.cartilages.length).toBeGreaterThan(2);
    expect(layer?.skeleton.length).toBeGreaterThan(1);
  });

  it("computes airway ratio, columellar angle and symmetry from demo basal contours", () => {
    const d = demoBasalContours();
    const m = airwayMetrics(d.right, d.left, d.columellaTop, d.columellaBase);
    expect(m.airwayAreaRatioPct).toBeGreaterThan(50);
    expect(m.airwayAreaRatioPct).toBeLessThan(100);
    expect(m.narrowed).toBe("L");
    expect(m.nostrilSymmetryIndex).toBeLessThan(100);
    expect(polygonArea(ellipseContour(0, 0, 10, 10))).toBeGreaterThan(200);
  });

  it("reads nasofacial and nasolabial angles from a demo profile", () => {
    const p = buildProfileContours(demoMesh("profile_right"));
    expect(p).not.toBeNull();
    expect(p!.dorsum.length).toBeGreaterThanOrEqual(2);
    expect(p!.tipChain.length).toBeGreaterThanOrEqual(3);
    expect(p!.nasofacialDeg).toBeGreaterThan(10);
    expect(p!.nasolabialDeg).toBeGreaterThan(40);
    expect(mirrorX({ x: 10, y: 4 }, 100).x).toBe(90);
  });
});
