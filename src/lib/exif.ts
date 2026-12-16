/**
 * Minimal JPEG EXIF reader for uploaded camera photos (DSLR, mirrorless, phone).
 *
 * Reads only the camera and exposure details that matter for photo documentation.
 * GPS and maker-note blocks are deliberately never read, and nothing from the original
 * file is stored: the saved photo is re-encoded from pixels, so it carries no metadata.
 */
export interface CameraExif {
  make?: string;
  model?: string;
  lens?: string;
  /** Focal length in mm as recorded by the camera. */
  focalLengthMm?: number;
  /** 35 mm-equivalent focal length, when the camera records it. */
  focalLength35mm?: number;
  /** EXIF orientation 1–8 (1 = upright). Browsers apply it when decoding. */
  orientation?: number;
  /** Camera clock time, as written by the camera (no time zone). */
  takenAt?: string;
  exposureS?: number;
  fNumber?: number;
  iso?: number;
}

const TAGS: Record<number, keyof CameraExif | "exifPointer"> = {
  0x010f: "make",
  0x0110: "model",
  0x0112: "orientation",
  0x8769: "exifPointer",
  0x829a: "exposureS",
  0x829d: "fNumber",
  0x8827: "iso",
  0x9003: "takenAt",
  0x920a: "focalLengthMm",
  0xa405: "focalLength35mm",
  0xa434: "lens",
};

/** Returns the camera details in a JPEG, or null when the file has no readable EXIF block. */
export function readExif(buf: ArrayBuffer): CameraExif | null {
  const v = new DataView(buf);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null; // not a JPEG
  let off = 2;
  while (off + 4 <= v.byteLength) {
    const marker = v.getUint16(off);
    if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) break; // start of scan: no more headers
    const len = v.getUint16(off + 2);
    if (marker === 0xffe1 && off + 10 <= v.byteLength && v.getUint32(off + 4) === 0x45786966 /* "Exif" */) {
      try { return readTiff(v, off + 10, Math.min(v.byteLength, off + 2 + len)); } catch { return null; }
    }
    off += 2 + len;
  }
  return null;
}

function readTiff(v: DataView, start: number, end: number): CameraExif | null {
  const order = v.getUint16(start);
  if (order !== 0x4949 && order !== 0x4d4d) return null;
  const le = order === 0x4949;
  const u16 = (o: number) => v.getUint16(o, le);
  const u32 = (o: number) => v.getUint32(o, le);
  const out: CameraExif = {};
  const seen = new Set<number>();

  const readIfd = (rel: number) => {
    const at = start + rel;
    if (seen.has(at) || at + 2 > end) return;
    seen.add(at);
    const n = u16(at);
    for (let i = 0; i < n; i++) {
      const e = at + 2 + i * 12;
      if (e + 12 > end) return;
      const tag = TAGS[u16(e)];
      if (!tag) continue;
      const type = u16(e + 2), count = u32(e + 4);
      const val = readValue(type, count, e + 8);
      if (val === undefined) continue;
      if (tag === "exifPointer") { if (typeof val === "number") readIfd(val); continue; }
      if (typeof val === "string") {
        if (tag === "make" || tag === "model" || tag === "lens" || tag === "takenAt") out[tag] = val;
      } else if (tag !== "make" && tag !== "model" && tag !== "lens" && tag !== "takenAt") {
        out[tag] = tag === "orientation" || tag === "iso" || tag === "focalLength35mm" ? Math.round(val) : round(val);
      }
    }
  };

  const readValue = (type: number, count: number, valOff: number): string | number | undefined => {
    const size = ({ 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 } as Record<number, number>)[type];
    if (!size || count === 0) return undefined;
    const ptr = size * count > 4 ? start + u32(valOff) : valOff;
    if (ptr + size * count > end) return undefined;
    switch (type) {
      case 2: { // ASCII
        let s = "";
        for (let i = 0; i < count; i++) { const c = v.getUint8(ptr + i); if (c === 0) break; s += String.fromCharCode(c); }
        s = s.trim();
        return s ? s.slice(0, 80) : undefined;
      }
      case 3: return u16(ptr);
      case 4: return u32(ptr);
      case 9: return v.getInt32(ptr, le);
      case 5: { const d = u32(ptr + 4); return d ? u32(ptr) / d : undefined; }
      case 10: { const d = v.getInt32(ptr + 4, le); return d ? v.getInt32(ptr, le) / d : undefined; }
      default: return undefined;
    }
  };

  readIfd(u32(start + 4));
  return Object.keys(out).length ? out : null;
}

const round = (x: number) => (x >= 1 ? Math.round(x * 100) / 100 : Math.round(x * 1e6) / 1e6);

/** Short human description, e.g. "Canon EOS R6 · 50 mm · f/8 · 1/125 s · ISO 200". */
export function describeCamera(c: CameraExif | null | undefined): string {
  if (!c) return "";
  const parts: string[] = [];
  const name = c.model ? (c.make && !c.model.toLowerCase().startsWith(c.make.toLowerCase().split(" ")[0]) ? `${c.make} ${c.model}` : c.model) : c.make;
  if (name) parts.push(name);
  if (c.focalLengthMm) parts.push(`${c.focalLengthMm} mm${c.focalLength35mm && c.focalLength35mm !== Math.round(c.focalLengthMm) ? ` (${c.focalLength35mm} mm equiv.)` : ""}`);
  if (c.fNumber) parts.push(`f/${c.fNumber}`);
  if (c.exposureS) parts.push(c.exposureS < 1 ? `1/${Math.round(1 / c.exposureS)} s` : `${c.exposureS} s`);
  if (c.iso) parts.push(`ISO ${c.iso}`);
  return parts.join(" · ");
}
