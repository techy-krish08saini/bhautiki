import { describe, expect, it } from "vitest";
import { TASKS, easeShown, initialTasks, isReady, progressOf, statusLine } from "./readiness";

describe("intro readiness", () => {
  it("the weights add up to exactly 1", () => {
    expect(TASKS.reduce((a, t) => a + t.weight, 0)).toBeCloseTo(1, 12);
  });

  it("progress only counts finished tasks; ready only when none is pending", () => {
    const t = initialTasks();
    expect(progressOf(t)).toBe(0);
    t.page = "done";
    t.fonts = "done";
    expect(progressOf(t)).toBeCloseTo(0.5, 12);
    expect(isReady(t)).toBe(false);
    t.cosmos = "skipped";
    t.scenes = "done";
    expect(progressOf(t)).toBeCloseTo(1, 12);
    expect(isReady(t)).toBe(true);
    expect(statusLine(t)).toMatch(/3D view unavailable/);
  });

  it("the number shown never runs ahead of the real progress", () => {
    let shown = 0;
    for (let i = 0; i < 500; i++) {
      shown = easeShown(shown, 0.5, 1 / 60);
      expect(shown).toBeLessThanOrEqual(0.5);
    }
    expect(shown).toBeCloseTo(0.5, 6);
    expect(easeShown(0.9, 0.6, 1 / 60)).toBe(0.6);
  });

  it("the status line names the first task still running", () => {
    const t = initialTasks();
    t.page = "done";
    expect(statusLine(t)).toBe("Setting the type");
  });
});
