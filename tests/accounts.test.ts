import { describe, expect, it } from "vitest";
import { pickUsername, simplePassword, usernameStem } from "@/lib/accounts";

describe("usernameStem", () => {
  it("uses the given name and drops a leading title", () => {
    expect(usernameStem("Dr. Drishti")).toBe("drishti");
    expect(usernameStem("Vijayalakshmi Subramaniam")).toBe("vijayalakshmi");
    expect(usernameStem("  Mr Hemaraja  ")).toBe("hemaraja");
  });

  it("rejects a name with no letters", () => {
    expect(usernameStem("   ")).toBeNull();
    expect(usernameStem("Dr.")).toBeNull();
  });
});

describe("pickUsername", () => {
  it("appends a short number and skips taken names", () => {
    const used = new Set(["drishti42"]);
    const seq = [0.355, 0.355, 0.12]; // 10+floor(0.355*90)=41? 0.355*90=31.95 -> 41; second same; third 10+10=20
    let i = 0;
    const rand = () => seq[i++] ?? 0;
    expect(pickUsername("drishti", (c) => used.has(c), rand)).toBe("drishti41");
    used.add("drishti41");
    i = 0;
    expect(pickUsername("drishti", (c) => used.has(c), rand)).toBe("drishti20");
  });
});

describe("simplePassword", () => {
  it("is a word, a hyphen and four digits, at least 10 characters", () => {
    const pw = simplePassword(() => 0);
    expect(pw).toBe("amber-1000");
    expect(pw.length).toBeGreaterThanOrEqual(10);
    expect(pw).toMatch(/^[a-z]+-\d{4}$/);
    expect(/[A-Za-z]/.test(pw) && /[0-9]/.test(pw)).toBe(true);
  });

  it("stays in the easy pattern across the word list", () => {
    for (let n = 0; n < 17; n++) {
      let call = 0;
      const pw = simplePassword(() => (call++ === 0 ? n / 17 : 0.5));
      expect(pw.length).toBeGreaterThanOrEqual(10);
      expect(pw).toMatch(/^[a-z]+-\d{4}$/);
    }
  });
});
