import { describe, expect, it } from "vitest";
import { G, createProjectileState, maxHeight, pathY, projectileAt, range, timeOfFlight, timeToTop } from "./model";

describe("projectile", () => {
  it("level ground: R = u² sin 2θ / g, H = u² sin² θ / 2g, T = 2u sin θ / g", () => {
    const p = { u: 20, theta: 30, h: 0 };
    expect(range(p)).toBeCloseTo((400 * Math.sin(Math.PI / 3)) / G, 10);
    expect(maxHeight(p)).toBeCloseTo((400 * 0.25) / (2 * G), 10);
    expect(timeOfFlight(p)).toBeCloseTo((2 * 20 * 0.5) / G, 10);
  });

  it("45° gives the largest range on level ground", () => {
    const r = (theta: number) => range({ u: 20, theta, h: 0 });
    expect(r(45)).toBeGreaterThan(r(44));
    expect(r(45)).toBeGreaterThan(r(46));
  });

  it("complementary angles give the same range", () => {
    expect(range({ u: 25, theta: 20, h: 0 })).toBeCloseTo(range({ u: 25, theta: 70, h: 0 }), 10);
  });

  it("horizontal launch from a height: t = √(2h/g)", () => {
    const p = { u: 10, theta: 0, h: 20 };
    expect(timeOfFlight(p)).toBeCloseTo(Math.sqrt((2 * 20) / G), 10);
    expect(range(p)).toBeCloseTo(10 * Math.sqrt((2 * 20) / G), 10);
  });

  it("vₓ stays constant, v_y is zero at the top", () => {
    const p = { u: 20, theta: 50, h: 0 };
    const s = createProjectileState(p);
    projectileAt(p, 0.7, s);
    expect(s.vx).toBeCloseTo(20 * Math.cos((50 * Math.PI) / 180), 10);
    projectileAt(p, timeToTop(p), s);
    expect(s.vy).toBeCloseTo(0, 10);
    expect(s.y).toBeCloseTo(maxHeight(p), 10);
  });

  it("the path matches the trajectory equation", () => {
    const p = { u: 18, theta: 35, h: 5 };
    const s = projectileAt(p, 1.1, createProjectileState(p));
    expect(pathY(p, s.x)).toBeCloseTo(s.y, 10);
  });
});
