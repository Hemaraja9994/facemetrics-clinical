import { describe, expect, it } from "vitest";
import { describeCamera, readExif } from "../src/lib/exif";
import { guessView } from "../src/lib/quality/viewGuess";

/** Builds a minimal JPEG with an EXIF block: IFD0 (Make, Model, Orientation, GPS pointer, Exif pointer) and an Exif IFD. */
function jpegWithExif(le: boolean): ArrayBuffer {
  const tiff: number[] = [];
  const u16 = (v: number) => (le ? [v & 255, v >> 8] : [v >> 8, v & 255]);
  const u32 = (v: number) => (le ? [v & 255, (v >> 8) & 255, (v >> 16) & 255, v >>> 24] : [v >>> 24, (v >> 16) & 255, (v >> 8) & 255, v & 255]);
  const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0)).concat(0);
  const make = ascii("Canon"), model = ascii("Canon EOS R6"), date = ascii("2019:05:14 10:22:03");
  // Layout: header(8) | IFD0 (2 + 5*12 + 4 = 66) | Exif IFD (2 + 4*12 + 4 = 54) | data
  const ifd0 = 8, exifIfd = ifd0 + 66, data = exifIfd + 54;
  const makeAt = data, modelAt = makeAt + make.length, dateAt = modelAt + model.length, focalAt = dateAt + date.length, expAt = focalAt + 8;
  tiff.push(...(le ? [0x49, 0x49] : [0x4d, 0x4d]), ...u16(42), ...u32(ifd0));
  const entry = (tag: number, type: number, count: number, value: number[]) => [...u16(tag), ...u16(type), ...u32(count), ...value];
  tiff.push(...u16(5),
    ...entry(0x010f, 2, make.length, u32(makeAt)),
    ...entry(0x0110, 2, model.length, u32(modelAt)),
    ...entry(0x0112, 3, 1, [...u16(6), 0, 0]),
    ...entry(0x8769, 4, 1, u32(exifIfd)),
    ...entry(0x8825, 4, 1, u32(0)), // GPS pointer: must be ignored
    ...u32(0));
  tiff.push(...u16(4),
    ...entry(0x829a, 5, 1, u32(expAt)),
    ...entry(0x9003, 2, date.length, u32(dateAt)),
    ...entry(0x920a, 5, 1, u32(focalAt)),
    ...entry(0xa405, 3, 1, [...u16(50), 0, 0]),
    ...u32(0));
  tiff.push(...make, ...model, ...date, ...u32(50), ...u32(1), ...u32(1), ...u32(125));
  const app1 = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const len = app1.length + 2;
  const bytes = [0xff, 0xd8, 0xff, 0xe1, len >> 8, len & 255, ...app1, 0xff, 0xda, 0, 2, 0xff, 0xd9];
  return new Uint8Array(bytes).buffer;
}

describe("readExif", () => {
  for (const le of [true, false]) {
    it(`reads camera details (${le ? "little" : "big"}-endian) and never GPS`, () => {
      const e = readExif(jpegWithExif(le));
      expect(e).toEqual({ make: "Canon", model: "Canon EOS R6", orientation: 6, exposureS: 0.008, takenAt: "2019:05:14 10:22:03", focalLengthMm: 50, focalLength35mm: 50 });
      expect(JSON.stringify(e)).not.toMatch(/gps/i);
    });
  }
  it("returns null for non-JPEG data and JPEGs without EXIF", () => {
    expect(readExif(new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer)).toBeNull();
    expect(readExif(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2]).buffer)).toBeNull();
  });
  it("describes the camera without repeating the maker", () => {
    expect(describeCamera(readExif(jpegWithExif(true)))).toBe("Canon EOS R6 · 50 mm · 1/125 s");
    expect(describeCamera({ make: "NIKON CORPORATION", model: "D750", focalLengthMm: 85, fNumber: 8, iso: 200 })).toBe("NIKON CORPORATION D750 · 85 mm · f/8 · ISO 200");
  });
});

describe("guessView", () => {
  const pose = (yaw: number) => ({ yaw, pitch: 0, roll: 0 });
  it("tells frontal, smile, oblique and lateral views apart by yaw", () => {
    expect(guessView(pose(3))).toBe("frontal");
    expect(guessView(pose(-4), { mouthSmileLeft: 0.7 })).toBe("frontal_smile");
    expect(guessView(pose(44))).toBe("right_oblique");
    expect(guessView(pose(-40))).toBe("left_oblique");
    expect(guessView(pose(80))).toBe("right_lateral");
    expect(guessView(pose(-75))).toBe("left_lateral");
  });
  it("leaves the choice to the clinician when no face was found", () => {
    expect(guessView(null)).toBeNull();
  });
});
