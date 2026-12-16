import { describe, expect, it } from "vitest";
import { hashPassword, passwordProblem, randomToken, sha256Hex, verifyPassword } from "@/lib/server/password";

describe("password hashing", () => {
  it("verifies the right password and rejects a wrong one", async () => {
    const stored = await hashPassword("correct horse battery", 1000);
    expect(stored.startsWith("pbkdf2$1000$")).toBe(true);
    expect(await verifyPassword("correct horse battery", stored)).toBe(true);
    expect(await verifyPassword("correct horse batterY", stored)).toBe(false);
  });

  it("uses a fresh salt each time", async () => {
    expect(await hashPassword("same password", 1000)).not.toBe(await hashPassword("same password", 1000));
  });

  it("rejects missing or malformed hashes", async () => {
    expect(await verifyPassword("x", null)).toBe(false);
    expect(await verifyPassword("x", "")).toBe(false);
    expect(await verifyPassword("x", "md5$abc")).toBe(false);
    expect(await verifyPassword("x", "pbkdf2$0$AAAA$AAAA")).toBe(false);
  });

  it("enforces a minimum length", () => {
    expect(passwordProblem("short")).toMatch(/at least 10/);
    expect(passwordProblem(undefined)).toBeTruthy();
    expect(passwordProblem("long enough pw")).toBeNull();
  });
});

describe("tokens", () => {
  it("are URL-safe and unique", () => {
    const a = randomToken(), b = randomToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
  });

  it("hash with SHA-256", async () => {
    expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});
