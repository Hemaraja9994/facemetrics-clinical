import { describe, expect, it } from "vitest";
import { livePoseReliable, POSE_INSTRUCTIONS, POSE_TARGETS, poseCorrections } from "@/lib/pose3d/targets";
import { VIEW_TARGETS } from "@/lib/quality/gates";
import type { ViewId } from "@/lib/types";

const views = Object.keys(VIEW_TARGETS) as ViewId[];

describe("3D pose guide targets", () => {
  it("has a target and an instruction for every view", () => {
    for (const v of views) {
      expect(POSE_TARGETS[v]).toBeDefined();
      expect(POSE_INSTRUCTIONS[v].length).toBeGreaterThan(20);
    }
  });

  it("puts each target inside the quality gate's own yaw range", () => {
    for (const v of views) {
      const r = VIEW_TARGETS[v].yaw;
      if (r) {
        expect(POSE_TARGETS[v].yaw).toBeGreaterThanOrEqual(r[0]);
        expect(POSE_TARGETS[v].yaw).toBeLessThanOrEqual(r[1]);
      }
    }
  });

  it("only trusts the live pose where the mesh is required", () => {
    expect(livePoseReliable("frontal")).toBe(true);
    expect(livePoseReliable("right_oblique")).toBe(true);
    expect(livePoseReliable("right_lateral")).toBe(false);
    expect(livePoseReliable("basal")).toBe(false);
  });
});

describe("poseCorrections", () => {
  it("reports every step on target when the pose matches", () => {
    const s = poseCorrections("frontal", { yaw: 1, pitch: -2, roll: 0.5 });
    expect(s.every((x) => x.done)).toBe(true);
  });

  it("turns toward the patient's left to reach a right oblique", () => {
    const s = poseCorrections("right_oblique", { yaw: 10, pitch: 0, roll: 0 });
    expect(s[0]).toEqual({ text: "Turn 35° toward the patient's left", done: false });
  });

  it("turns toward the patient's right when over-rotated", () => {
    const s = poseCorrections("frontal", { yaw: 20, pitch: 0, roll: 0 });
    expect(s[0].text).toBe("Turn 20° toward the patient's right");
  });

  it("matches the quality gate's chin and level hints", () => {
    const s = poseCorrections("frontal", { yaw: 0, pitch: 15, roll: 6 });
    const open = s.filter((x) => !x.done).map((x) => x.text);
    expect(open).toContain("Lower the chin about 15°");
    expect(open).toContain("Tilt the head toward the patient's right shoulder about 6°");
    // largest relative error first: roll 6/3 = 2.0, pitch 15/6 = 2.5
    expect(open[0]).toBe("Lower the chin about 15°");
  });
});
