import { describe, expect, it } from "vitest";
import { detectPlatform } from "@/lib/client/install";

describe("install button platform", () => {
  it("shows the Add to Home Screen steps on iPhone and iPad", () => {
    expect(detectPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1")).toBe("ios");
    // iPadOS reports itself as a Mac, but has a touch screen
    expect(detectPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15", "MacIntel", 5)).toBe("ios");
  });
  it("recognises Android", () => {
    expect(detectPlatform("Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36")).toBe("android");
  });
  it("treats Windows and Mac computers as desktop", () => {
    expect(detectPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0")).toBe("desktop");
    expect(detectPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15", "MacIntel", 0)).toBe("desktop");
  });
});
