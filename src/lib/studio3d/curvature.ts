/**
 * Per-vertex mean-curvature estimate for topography shading.
 * Positive values are depressions (neighbours sit along the outward normal);
 * negative values are prominences such as the nasal dorsum and tip.
 */

export function vertexCurvature(positions: ArrayLike<number>, indices: ArrayLike<number>, normals: ArrayLike<number>): Float32Array {
  const n = Math.floor(positions.length / 3);
  const acc = new Float32Array(n * 3);
  const count = new Float32Array(n);
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    addNeighbour(acc, count, a, b, positions);
    addNeighbour(acc, count, a, c, positions);
    addNeighbour(acc, count, b, a, positions);
    addNeighbour(acc, count, b, c, positions);
    addNeighbour(acc, count, c, a, positions);
    addNeighbour(acc, count, c, b, positions);
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const k = count[i] || 1;
    const dx = acc[i * 3] / k - positions[i * 3];
    const dy = acc[i * 3 + 1] / k - positions[i * 3 + 1];
    const dz = acc[i * 3 + 2] / k - positions[i * 3 + 2];
    out[i] = dx * normals[i * 3] + dy * normals[i * 3 + 1] + dz * normals[i * 3 + 2];
  }
  return out;
}

function addNeighbour(acc: Float32Array, count: Float32Array, from: number, to: number, positions: ArrayLike<number>) {
  acc[from * 3] += positions[to * 3];
  acc[from * 3 + 1] += positions[to * 3 + 1];
  acc[from * 3 + 2] += positions[to * 3 + 2];
  count[from] += 1;
}

/** Map curvature to an RGB triple in 0..1 for a clinical topography palette. */
export function curvatureColor(value: number, scale = 8): [number, number, number] {
  const t = Math.max(-1, Math.min(1, value * scale));
  if (t >= 0) {
    // depression: cool teal → deep indigo
    return [0.18 + 0.12 * (1 - t), 0.42 + 0.28 * (1 - t), 0.62 + 0.28 * t];
  }
  const u = -t;
  // prominence: warm ivory → amber highlight
  return [0.78 + 0.18 * u, 0.74 + 0.08 * u, 0.62 - 0.28 * u];
}

export function curvatureVertexColors(curvature: Float32Array, scale = 8): Float32Array {
  const colors = new Float32Array(curvature.length * 3);
  for (let i = 0; i < curvature.length; i++) {
    const [r, g, b] = curvatureColor(curvature[i], scale);
    colors[i * 3] = r; colors[i * 3 + 1] = g; colors[i * 3 + 2] = b;
  }
  return colors;
}
