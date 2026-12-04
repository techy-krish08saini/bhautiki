import { describe, expect, it } from "vitest";
import { sanitizeClass, sanitizeProgress } from "./sanitize";

describe("sanitizeProgress", () => {
  it("keeps well-formed progress", () => {
    const p = sanitizeProgress({
      chapters: { "11/motion-in-a-plane": { done: ["hook", "lab"], quiz: { score: 3, total: 5 }, visitedAt: 10 } },
      lastVisited: "11/motion-in-a-plane",
    });
    expect(p.chapters["11/motion-in-a-plane"]).toEqual({ done: ["hook", "lab"], quiz: { score: 3, total: 5 }, visitedAt: 10 });
    expect(p.lastVisited).toBe("11/motion-in-a-plane");
  });

  it.each([null, undefined, 42, "x", [], { chapters: "nope" }, { chapters: [] }])("survives garbage: %j", (raw) => {
    expect(sanitizeProgress(raw)).toEqual({ chapters: {}, lastVisited: null });
  });

  it("drops bad keys, unknown sections, impossible quiz scores and script-like values", () => {
    const p = sanitizeProgress({
      chapters: {
        "../../etc": { done: ["hook"], visitedAt: 1 },
        "13/x": { done: [], visitedAt: 1 },
        "__proto__": { done: [], visitedAt: 1 },
        "12/optics": { done: ["hook", "hook", "<img onerror=x>", 5], quiz: { score: 9, total: 3 }, visitedAt: "now" },
      },
      lastVisited: "javascript:alert(1)",
    });
    expect(Object.keys(p.chapters)).toEqual(["12/optics"]);
    expect(p.chapters["12/optics"]).toEqual({ done: ["hook"], visitedAt: 0 });
    expect(p.lastVisited).toBeNull();
  });

  it("caps how many chapters it reads", () => {
    const chapters = Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`11/c${i}`, { done: [], visitedAt: 1 }]));
    expect(Object.keys(sanitizeProgress({ chapters }).chapters).length).toBe(64);
  });
});

describe("sanitizeClass", () => {
  it("accepts only 11 or 12", () => {
    expect(sanitizeClass({ cls: "12" })).toBe("12");
    expect(sanitizeClass({ cls: "13" })).toBeNull();
    expect(sanitizeClass("12")).toBeNull();
    expect(sanitizeClass(null)).toBeNull();
  });
});
