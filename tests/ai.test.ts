import { describe, expect, it } from "vitest";
import { aiErrorMessage, parseDraft, wordOverlap } from "../src/lib/ai";
import { stableStringify } from "../src/lib/report";

describe("AI draft parsing", () => {
  it("reads JSON inside a code fence", () => {
    const d = parseDraft('Here it is:\n```json\n{"interpretation":"A","provisional_diagnosis":"B","differential":["C","D"],"plan":"E"}\n```');
    expect(d).toEqual({ interpretation: "A", provisional_diagnosis: "B", differential: "C\nD", plan: "E" });
  });
  it("accepts an object and fills missing keys with empty text", () => {
    expect(parseDraft({ interpretation: "only this" }).plan).toBe("");
  });
  it("rejects an empty answer", () => {
    expect(() => parseDraft("{}")).toThrow();
    expect(() => parseDraft("no json here")).toThrow();
  });
});

describe("draft vs final overlap", () => {
  it("is 1 for the same words and 0 for none shared", () => {
    expect(wordOverlap("Mild dorsal hump", "mild dorsal hump.")).toBe(1);
    expect(wordOverlap("alpha", "beta")).toBe(0);
    expect(wordOverlap("", "")).toBeNull();
  });
});

describe("AI errors", () => {
  it("explains the daily allowance", () => {
    expect(aiErrorMessage(new Error("4006: you have used up your daily free allocation of 10,000 neurons")).status).toBe(429);
    expect(aiErrorMessage(new Error("network")).status).toBe(502);
  });
});

describe("report hashing input", () => {
  it("does not depend on key order", () => {
    expect(stableStringify({ b: 1, a: [{ d: 2, c: null }] })).toBe(stableStringify({ a: [{ c: null, d: 2 }], b: 1 }));
    expect(stableStringify({ a: 1, x: undefined })).toBe('{"a":1}');
  });
});
