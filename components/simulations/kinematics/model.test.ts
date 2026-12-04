import { describe, expect, it } from "vitest";
import { G, carAt, createCarState, fallAt, stopTime, stoppingDistance } from "./model";

const p = { u: 20, tr: 1, b: 5 };

describe("braking car", () => {
  it("stopping distance is u·t_r + u²/2b (20 m + 40 m)", () => {
    expect(stoppingDistance(p)).toBeCloseTo(60, 10);
    expect(stopTime(p)).toBeCloseTo(5, 10);
  });

  it("keeps its speed during the reaction time", () => {
    const s = carAt(p, 0.6, createCarState());
    expect(s.v).toBe(20);
    expect(s.x).toBeCloseTo(12, 10);
    expect(s.a).toBe(0);
  });

  it("obeys v² = u² − 2b·s while braking", () => {
    const s = carAt(p, 2.7, createCarState());
    const braked = s.x - 20;
    expect(s.v * s.v).toBeCloseTo(400 - 2 * 5 * braked, 8);
  });

  it("is continuous where braking starts and comes to rest at the end", () => {
    const a = carAt(p, 1 - 1e-9, createCarState());
    const b = carAt(p, 1 + 1e-9, createCarState());
    expect(a.x).toBeCloseTo(b.x, 6);
    const end = carAt(p, 99, createCarState());
    expect(end.v).toBe(0);
    expect(end.x).toBeCloseTo(60, 10);
  });
});

describe("free fall", () => {
  it("lands after √(2h/g)", () => {
    const f = fallAt(45, 100);
    expect(f.tLand).toBeCloseTo(Math.sqrt(90 / G), 10);
    expect(f.y).toBeCloseTo(0, 10);
    expect(fallAt(45, 1).y).toBeCloseTo(45 - 0.5 * G, 10);
  });
});
