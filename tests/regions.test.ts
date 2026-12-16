import { describe, it, expect } from "vitest";
import { convexHull, pointInPolygon, polygonArea, regionChanges, regionPolygons } from "@/lib/compare/regions";
import { REGION_MESH } from "@/lib/compare/regionDefs";

describe("regions", () => {
  it("hull and area of a square with an interior point", () => {
    const h = convexHull([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 2 }, { x: 1, y: 1 }]);
    expect(h).toHaveLength(4);
    expect(polygonArea(h)).toBeCloseTo(4, 10);
    expect(pointInPolygon({ x: 1, y: 1 }, h)).toBe(true);
    expect(pointInPolygon({ x: 3, y: 1 }, h)).toBe(false);
  });
  it("every region has vertices and right/left regions are mirror sized", () => {
    for (const [k, v] of Object.entries(REGION_MESH)) expect(v.length, k).toBeGreaterThanOrEqual(5);
    expect(REGION_MESH.cheek_R.length).toBe(REGION_MESH.cheek_L.length);
    expect(REGION_MESH.periorbital_R.length).toBe(REGION_MESH.periorbital_L.length);
  });
  it("a 10% linear enlargement of a region gives ≈21% area change", () => {
    const mesh: [number, number][] = Array.from({ length: 478 }, (_, i) => [100 + (i % 23) * 7, 100 + Math.floor(i / 23) * 9]);
    const a = regionPolygons(mesh);
    const big = mesh.map(([x, y]) => [x * 1.1, y * 1.1] as [number, number]);
    const b = regionPolygons(big);
    const ch = regionChanges({ chin: a.chin }, { chin: b.chin });
    expect(ch[0].areaChangePct).toBeCloseTo(21, 5);
  });
  it("colour change inside a region", () => {
    const W = 20, H = 20, A = new Uint8ClampedArray(W * H * 4), B = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < W * H; i++) { A.set([180, 140, 120, 255], i * 4); B.set([215, 115, 110, 255], i * 4); }
    const poly = { r: [{ x: 2, y: 2 }, { x: 15, y: 2 }, { x: 15, y: 15 }, { x: 2, y: 15 }] };
    const ch = regionChanges(poly, poly, { a: A, b: B, width: W, height: H, k: 1 });
    expect(ch[0].meanDeltaA!).toBeGreaterThan(5);
    expect(ch[0].changedFrac).toBe(1);
  });
});
