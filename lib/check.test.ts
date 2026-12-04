import { describe, expect, it } from "vitest";
import { isClose, parseAnswer } from "./check";

describe("parseAnswer", () => {
  it.each([
    ["4.9", 4.9],
    ["4,9", 4.9],
    ["-2.5", -2.5],
    ["−2.5", -2.5],
    ["4.9e3", 4900],
    ["4.9 × 10^3", 4900],
    ["6.67x10^-11", 6.67e-11],
    ["20 m/s", 20],
    [".5", 0.5],
  ])("%s → %d", (raw, v) => expect(parseAnswer(raw)).toBeCloseTo(v as number, 15));

  it("rejects non-numbers", () => {
    expect(parseAnswer("")).toBeNull();
    expect(parseAnswer("abc")).toBeNull();
  });
});

describe("isClose", () => {
  it("accepts within 2 %", () => expect(isClose(40.4, 40.8)).toBe(true));
  it("rejects outside 2 %", () => expect(isClose(39, 40.8)).toBe(false));
});
