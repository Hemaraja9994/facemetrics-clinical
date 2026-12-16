import { describe, expect, it } from "vitest";
import { cleanRecord, describeFields, CASE_HISTORY_FIELDS, investigationList, recommendationList } from "../src/lib/clinical";

describe("clinical records", () => {
  it("keeps known case-history fields and drops unknown ones", () => {
    const d = cleanRecord("case_history", { chief_complaint: " Dorsal hump ", smoking: "Never", functional_concerns: ["Snoring", "Made up"], antithrombotics: false, evil: "x" });
    expect(d).toEqual({ chief_complaint: "Dorsal hump", smoking: "Never", functional_concerns: ["Snoring"], antithrombotics: false });
  });
  it("rejects unknown select options and out-of-range scales", () => {
    expect(() => cleanRecord("case_history", { smoking: "Sometimes" })).toThrow();
    expect(() => cleanRecord("monitoring", { date: "2026-12-16", pain: 11 })).toThrow();
    expect(() => cleanRecord("monitoring", { pain: 3 })).toThrow(/date/);
  });
  it("accepts module investigations and custom ones only", () => {
    const d = cleanRecord("investigations", {
      "Pure-tone audiometry": { status: "Done", date: "2026-12-01", result: "Normal" },
      "Other: Allergy test": { status: "Advised" },
      "Not a test": { status: "Done" },
      "ECG": { status: "Maybe" },
    }, "otoplasty");
    expect(Object.keys(d)).toEqual(["Pure-tone audiometry", "Other: Allergy test"]);
    expect(investigationList("otoplasty")[0]).toBe("Pure-tone audiometry");
  });
  it("only keeps recommendations from the list the clinician sees", () => {
    const d = cleanRecord("recommendations", { selected: ["ENT airway assessment", "Buy our cream"], follow_up_date: "2027-01-10" }, "rhinoplasty");
    expect(d).toEqual({ selected: ["ENT airway assessment"], follow_up_date: "2027-01-10" });
    expect(recommendationList("lip")).toContain("Speech and oral-motor review by SLP");
  });
  it("describes fields for reports", () => {
    expect(describeFields(CASE_HISTORY_FIELDS, { antithrombotics: true, functional_concerns: ["Snoring", "Mouth breathing"] }))
      .toEqual([{ label: "Functional concerns", value: "Snoring, Mouth breathing" }, { label: "Takes anticoagulant, antiplatelet or herbal blood thinners", value: "Yes" }]);
  });
  it("requires note text", () => {
    expect(() => cleanRecord("note", { text: "  " })).toThrow();
    expect(cleanRecord("note", { text: "Seen", source: { attachment_id: "AT-1", name: "cbc.pdf" } })).toEqual({ text: "Seen", source: { attachment_id: "AT-1", name: "cbc.pdf" } });
  });
});
