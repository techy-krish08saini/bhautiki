import { describe as group, expect, it } from "vitest";
import { describe, image, principalRays, type OpticsParams } from "./model";

const lens = (u: number, f = 20, element: OpticsParams["element"] = "convex-lens"): OpticsParams => ({ element, u, f, h: 2 });

/** Where two rays' final segments (or their extensions) cross. */
function crossing(p: OpticsParams) {
  const rays = principalRays(p);
  const last = (r: ReturnType<typeof principalRays>[number]) => {
    const real = r.filter((s) => !s.virtual);
    return real[real.length - 1];
  };
  const [s1, s2] = [last(rays[0]), last(rays[1])];
  const d1 = [s1.b[0] - s1.a[0], s1.b[1] - s1.a[1]];
  const d2 = [s2.b[0] - s2.a[0], s2.b[1] - s2.a[1]];
  const den = d1[0] * d2[1] - d1[1] * d2[0];
  const t = ((s2.a[0] - s1.a[0]) * d2[1] - (s2.a[1] - s1.a[1]) * d2[0]) / den;
  return [s1.a[0] + t * d1[0], s1.a[1] + t * d1[1]];
}

group("lens formula", () => {
  it("convex lens, object at 30 cm, f = 20 cm: v = +60 cm, m = −2", () => {
    const img = image(lens(30));
    expect(img.v).toBeCloseTo(60, 10);
    expect(img.m).toBeCloseTo(-2, 10);
    expect(describe(img)).toBe("Real, inverted, magnified");
  });

  it("object at 2F gives a same-size image at 2F", () => {
    const img = image(lens(40));
    expect(img.v).toBeCloseTo(40, 10);
    expect(describe(img)).toBe("Real, inverted, same size");
  });

  it("magnifying glass: object inside F gives a virtual, erect, magnified image", () => {
    const img = image(lens(6, 10));
    expect(img.v).toBeCloseTo(-15, 10);
    expect(img.m).toBeCloseTo(2.5, 10);
    expect(img.real).toBe(false);
  });

  it("concave lens always gives a virtual, erect, diminished image", () => {
    for (const u of [5, 15, 40]) expect(describe(image(lens(u, 15, "concave-lens")))).toBe("Virtual, erect, diminished");
  });

  it("object at F: image at infinity", () => {
    expect(image(lens(20)).atInfinity).toBe(true);
  });
});

group("mirror formula", () => {
  it("concave mirror f = 15 cm, object at 10 cm: v = +30 cm (behind), m = 3", () => {
    const img = image({ element: "concave-mirror", u: 10, f: 15, h: 2 });
    expect(img.v).toBeCloseTo(30, 10);
    expect(img.m).toBeCloseTo(3, 10);
    expect(img.real).toBe(false);
  });

  it("concave mirror, object at C (2f): real, inverted, same size at C", () => {
    const img = image({ element: "concave-mirror", u: 20, f: 10, h: 2 });
    expect(img.v).toBeCloseTo(-20, 10);
    expect(describe(img)).toBe("Real, inverted, same size");
  });

  it("convex mirror: virtual, erect, diminished", () => {
    expect(describe(image({ element: "convex-mirror", u: 30, f: 15, h: 2 }))).toBe("Virtual, erect, diminished");
  });
});

group("principal rays meet at the image", () => {
  const cases: OpticsParams[] = [
    lens(30),
    lens(50),
    lens(6, 10),
    lens(25, 15, "concave-lens"),
    { element: "concave-mirror", u: 40, f: 15, h: 3 },
    { element: "concave-mirror", u: 10, f: 15, h: 2 },
    { element: "convex-mirror", u: 30, f: 15, h: 2 },
  ];
  it.each(cases)("$element, u = $u, f = $f", (p) => {
    const img = image(p);
    const [x, y] = crossing(p);
    expect(x).toBeCloseTo(img.v, 6);
    expect(y).toBeCloseTo(img.hImage, 6);
  });
});
