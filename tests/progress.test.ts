import { describe, expect, it } from "vitest";
import { journeySteps, nextAction, sessionToContinue, summariseSession, timepointLabel, type SessionProgressRow } from "../src/lib/progress/journey";
import { computeSymmetry, symmetryColor } from "../src/lib/progress/symmetry";
import { buildMatrix, retention } from "../src/lib/progress/study";
import { MODULE_BY_ID } from "../src/lib/modules/registry";
import type { ViewId } from "../src/lib/types";

const session = (over: Partial<SessionProgressRow> = {}): SessionProgressRow => ({
  id: "SE1", subject_id: "FM-1", module: "rhinoplasty", timepoint: "pre", days_from_surgery: null, created_at: "2026-12-01 10:00:00", created_by: "a@x.org",
  images: [], assessed: false, signed: false, ...over,
});
const views = MODULE_BY_ID.rhinoplasty.views;

describe("session progress", () => {
  it("starts at capture with nothing done", () => {
    const s = session();
    const sum = summariseSession(s);
    expect(sum.captured).toBe(0);
    expect(sum.required).toBe(views.length);
    expect(sum.nextView).toBe("frontal");
    expect(sum.completion).toBe(0);
    expect(nextAction(s).href).toBe("/sessions/SE1/capture/frontal");
  });

  it("moves to landmark checks once every view is taken, then assessment, then sign-off", () => {
    const imgs = views.map((v, i) => ({ id: `I${i}`, view: v, checked: false }));
    expect(nextAction(session({ images: imgs })).label).toBe("Check landmarks");
    const checked = imgs.map((im) => ({ ...im, checked: true }));
    expect(nextAction(session({ images: checked })).href).toBe("/sessions/SE1#assessment");
    expect(nextAction(session({ images: checked, assessed: true })).href).toBe("/sessions/SE1/report#signoff");
    const done = summariseSession(session({ images: checked, assessed: true, signed: true }));
    expect(done.complete).toBe(true);
    expect(done.completion).toBeCloseTo(1);
  });

  it("counts views without landmarks (documentation photos) as checked", () => {
    const s = session({ images: [{ id: "I1", view: "right_lateral_smile" as ViewId, checked: false }] });
    expect(summariseSession(s).checked).toBe(1);
  });

  it("uses the latest photo of a retaken view", () => {
    const s = session({ images: [{ id: "A", view: "frontal", checked: true }, { id: "B", view: "frontal", checked: false }] });
    expect(summariseSession(s).nextImage).toBe("B");
  });

  it("builds the journey with the first unfinished step as current", () => {
    const steps = journeySteps({ subject_id: "FM-1", case_history: false, sessions: [session()] });
    expect(steps.map((s) => s.state)).toEqual(["done", "current", "todo", "todo", "todo", "todo"]);
    const withHistory = journeySteps({ subject_id: "FM-1", case_history: true, sessions: [session()] });
    expect(withHistory.find((s) => s.state === "current")?.id).toBe("capture");
  });

  it("prefers the user's own unfinished session to continue", () => {
    const rows = [session({ id: "A", created_by: "other@x.org", created_at: "2026-12-03" }), session({ id: "B", created_at: "2026-12-02" })];
    expect(sessionToContinue(rows, "a@x.org")?.id).toBe("B");
    expect(sessionToContinue(rows, null)?.id).toBe("A");
  });

  it("labels timepoints in plain words", () => {
    expect(timepointLabel("m3")).toBe("3 months");
    expect(timepointLabel("pre")).toBe("Pre-op");
    expect(timepointLabel("custom")).toBe("custom");
  });
});

describe("symmetry", () => {
  const face = (shift = 0) => ({
    en_R: { x: 90, y: 100 }, en_L: { x: 110, y: 100 },
    ex_R: { x: 60, y: 100 }, ex_L: { x: 140 + shift, y: 100 },
    ch_R: { x: 80, y: 160 }, ch_L: { x: 120, y: 160 + shift },
  });
  it("is zero for a mirror-perfect face", () => {
    const r = computeSymmetry(face())!;
    expect(r.overall).toBeCloseTo(0);
    expect(r.regions.find((x) => x.id === "eyes")?.value).toBeCloseTo(0);
  });
  it("reports asymmetry as a percentage of intercanthal width", () => {
    const r = computeSymmetry(face(2))!;
    // 2 px off with a 20 px intercanthal width = 10 %
    expect(r.regions.find((x) => x.id === "eyes")?.value).toBeCloseTo(10);
    expect(r.regions.find((x) => x.id === "brows")?.value).toBeNull();
  });
  it("works on a tilted face", () => {
    const rot = (p: { x: number; y: number }) => ({ x: p.x * Math.cos(0.3) - p.y * Math.sin(0.3), y: p.x * Math.sin(0.3) + p.y * Math.cos(0.3) });
    const f = Object.fromEntries(Object.entries(face()).map(([k, v]) => [k, rot(v)]));
    expect(computeSymmetry(f)!.overall).toBeCloseTo(0);
  });
  it("needs both inner eye corners", () => {
    expect(computeSymmetry({ en_R: { x: 1, y: 1 } })).toBeNull();
  });
  it("colours on one darkening scale", () => {
    expect(symmetryColor(1)).not.toBe(symmetryColor(20));
  });
});

describe("study matrix", () => {
  const rows = [
    { subject_id: "FM-1", session_id: "S1", timepoint: "pre", days_from_surgery: null, created_at: "2026-01-01 09:00:00", images: 5, signed: 1 },
    { subject_id: "FM-1", session_id: "S2", timepoint: "pod7", days_from_surgery: 7, created_at: "2026-01-12 09:00:00", images: 5, signed: 0 },
    { subject_id: "FM-2", session_id: "S3", timepoint: "pre", days_from_surgery: null, created_at: "2026-02-01 09:00:00", images: 0, signed: 0 },
  ];
  it("fills cells and works out the next visit from the surgery date", () => {
    const m = buildMatrix(rows);
    const a = m.find((x) => x.subject_id === "FM-1")!;
    expect(a.cells.pre.state).toBe("signed");
    expect(a.cells.pod7.state).toBe("captured");
    expect(a.surgery).toBe("2026-01-05");
    expect(a.next).toEqual({ tp: "m1", due: "2026-02-04" });
    const b = m.find((x) => x.subject_id === "FM-2")!;
    expect(b.cells.pre.state).toBe("started");
    expect(b.next).toBeNull();
  });
  it("measures retention against subjects seen before surgery", () => {
    const r = retention(buildMatrix(rows));
    expect(r.find((x) => x.tp === "pod7")).toEqual({ tp: "pod7", n: 1, of: 2 });
  });
});
