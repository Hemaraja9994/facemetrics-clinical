"use client";

import type * as THREE_NS from "three";

/**
 * The 3D head used by the pose guide: the CC0 MakeHuman base mesh (head, neck and shoulders),
 * a computer-made person, not a scan of anyone. Stored in /public/models/head-guide.bin as
 * "FMH1", vertex count, index count, body triangle count, then float32 positions,
 * uint8 RGB colours (padded to 4 bytes) and uint16 triangle indices.
 */
let cache: Promise<{ positions: Float32Array; colors: Uint8Array; index: Uint16Array; bodyCount: number }> | null = null;

export function loadHeadData() {
  return (cache ??= fetch("/models/head-guide.bin").then(async (r) => {
    if (!r.ok) throw new Error(`head model ${r.status}`);
    const buf = await r.arrayBuffer();
    const dv = new DataView(buf);
    if (String.fromCharCode(...new Uint8Array(buf, 0, 4)) !== "FMH1") throw new Error("head model format");
    const nv = dv.getUint32(4, true), ni = dv.getUint32(8, true), nb = dv.getUint32(12, true);
    let o = 16;
    const positions = new Float32Array(buf.slice(o, o + nv * 12)); o += nv * 12;
    const colors = new Uint8Array(buf.slice(o, o + nv * 3)); o += nv * 3; o += (4 - ((nv * 3) % 4)) % 4;
    const index = new Uint16Array(buf.slice(o, o + ni * 2));
    return { positions, colors, index, bodyCount: nb };
  }));
}

/** A mesh of the head, centred on the face, with vertex colours and smooth shading. */
export async function makeHead(THREE: typeof THREE_NS) {
  const d = await loadHeadData();
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(d.positions, 3));
  g.setAttribute("color", new THREE.BufferAttribute(d.colors, 3, true));
  g.setIndex(new THREE.BufferAttribute(d.index, 1));
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 });
  return new THREE.Mesh(g, m);
}
