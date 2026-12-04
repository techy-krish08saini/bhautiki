import { describe, expect, it } from "vitest";
import { G, createTrackState, energies, stepTrack } from "./model";

describe("ball on a track", () => {
  it("without friction, v = √(2g(h₀ − y)) and K + U stays constant", () => {
    const p = { h0: 20, h1: 10, mu: 0, m: 1 };
    const s = createTrackState();
    const E0 = energies(p, s).total;
    for (let i = 0; i < 300; i++) {
      stepTrack(p, s, 0.01);
      const e = energies(p, s);
      expect(e.total / E0).toBeCloseTo(1, 3);
    }
    const e = energies(p, s);
    expect(Math.abs(s.v)).toBeCloseTo(Math.sqrt(2 * G * (20 - e.y)), 1);
  });

  it("cannot climb a hill higher than its start, so it rolls back", () => {
    const p = { h0: 10, h1: 12, mu: 0, m: 1 };
    const s = createTrackState();
    let maxX = 0;
    for (let i = 0; i < 1500; i++) {
      stepTrack(p, s, 0.01);
      maxX = Math.max(maxX, s.x);
    }
    expect(maxX).toBeLessThan(35); // never passes the top of the hill at x = 35
  });

  it("with friction, the energy lost from K + U appears as heat", () => {
    const p = { h0: 20, h1: 5, mu: 0.05, m: 2 };
    const s = createTrackState();
    const E0 = energies(p, s).total;
    for (let i = 0; i < 2000 && !s.stopped; i++) stepTrack(p, s, 0.01);
    const e = energies(p, s);
    expect(e.heat).toBeGreaterThan(0);
    expect(e.total / E0).toBeCloseTo(1, 2);
  });

  it("mass does not change the motion", () => {
    const a = createTrackState(), b = createTrackState();
    for (let i = 0; i < 200; i++) {
      stepTrack({ h0: 15, h1: 8, mu: 0.03, m: 1 }, a, 0.01);
      stepTrack({ h0: 15, h1: 8, mu: 0.03, m: 5 }, b, 0.01);
    }
    expect(a.x).toBeCloseTo(b.x, 10);
  });
});
