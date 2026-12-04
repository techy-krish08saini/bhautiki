/**
 * Images formed by thin lenses and spherical mirrors (NCERT Class 12, Ray Optics).
 * Cartesian sign convention: distances from the optical centre / pole, positive
 * in the direction the incident light travels (+x). A real object is on the
 * left, so u < 0. Convex lens f > 0, concave lens f < 0; concave mirror f < 0,
 * convex mirror f > 0. All lengths in cm.
 *
 *   Lens:    1/v − 1/u = 1/f        m = h′/h = v/u
 *   Mirror:  1/v + 1/u = 1/f        m = h′/h = −v/u        f = R/2
 *   Real image: lens v > 0 (behind the lens); mirror v < 0 (in front).
 */
export type Element = "convex-lens" | "concave-lens" | "concave-mirror" | "convex-mirror";

export type OpticsParams = {
  element: Element;
  u: number; // object distance, cm (a positive size; the signed value is −u)
  f: number; // focal length size, cm
  h: number; // object height, cm
};

export const isMirror = (e: Element) => e.endsWith("mirror");

/** Signed focal length under the sign convention. */
export const signedF = (p: OpticsParams) =>
  p.element === "convex-lens" || p.element === "convex-mirror" ? p.f : -p.f;

export type Image = {
  v: number; // signed image distance, cm (Infinity if parallel)
  m: number; // magnification
  hImage: number; // image height, cm
  real: boolean;
  erect: boolean;
  atInfinity: boolean;
};

export function image(p: OpticsParams): Image {
  const u = -p.u;
  const f = signedF(p);
  const mirror = isMirror(p.element);
  // Lens: 1/v = 1/f + 1/u.  Mirror: 1/v = 1/f − 1/u.
  const inv = mirror ? 1 / f - 1 / u : 1 / f + 1 / u;
  if (Math.abs(inv) < 1e-9) return { v: Infinity, m: Infinity, hImage: Infinity, real: true, erect: false, atInfinity: true };
  const v = 1 / inv;
  const m = mirror ? -v / u : v / u;
  return { v, m, hImage: m * p.h, real: mirror ? v < 0 : v > 0, erect: m > 0, atInfinity: false };
}

export function describe(img: Image) {
  if (img.atInfinity) return "At infinity: the rays come out parallel";
  const size = Math.abs(img.m) > 1.005 ? "magnified" : Math.abs(img.m) < 0.995 ? "diminished" : "same size";
  return `${img.real ? "Real" : "Virtual"}, ${img.erect ? "erect" : "inverted"}, ${size}`;
}

export type Segment = { a: [number, number]; b: [number, number]; virtual: boolean };

/**
 * The three principal rays from the object's tip, as 2D segments (cm).
 * Lens: parallel → through F′; through the centre, undeviated; through F → parallel.
 * Mirror: parallel → through F; to the pole, reflected symmetrically; through F → parallel.
 * Virtual segments are the backward extensions that locate a virtual image.
 */
export function principalRays(p: OpticsParams, reach = 90): Segment[][] {
  const u = -p.u, h = p.h, f = signedF(p);
  const mirror = isMirror(p.element);
  const img = image(p);
  const tip: [number, number] = [u, h];
  const rays: Segment[][] = [];
  const out = (from: [number, number], dir: [number, number]): Segment[] => {
    // Real outgoing segment, plus a dashed extension back to a virtual image.
    const len = reach / Math.hypot(dir[0], dir[1]);
    const segs: Segment[] = [{ a: from, b: [from[0] + dir[0] * len, from[1] + dir[1] * len], virtual: false }];
    if (!img.real && !img.atInfinity) segs.push({ a: from, b: [img.v, img.hImage], virtual: true });
    return segs;
  };
  const sx = mirror ? -1 : 1; // outgoing light travels −x after a mirror

  // 1. Parallel to the axis, then through (or away from) the focus.
  {
    const hit: [number, number] = [0, h];
    let d: [number, number] = [f, -h]; // along the line joining (0, h) and (f, 0)
    if (Math.sign(d[0]) !== sx) d = [-d[0], -d[1]];
    rays.push([{ a: tip, b: hit, virtual: false }, ...out(hit, d)]);
  }
  // 2. Through the optical centre (lens) or to the pole (mirror).
  {
    const hit: [number, number] = [0, 0];
    const d: [number, number] = mirror ? [u, -h] : [-u, -h];
    rays.push([{ a: tip, b: hit, virtual: false }, ...out(hit, d)]);
  }
  // 3. Towards the focus on the object's side (lens: F at x = −f; mirror: F at x = f), then parallel.
  {
    const fx = mirror ? f : -f;
    if (Math.abs(fx - u) > 1e-6 && Math.abs(fx) > 1e-6) {
      const y = h * (fx / (fx - u)); // where the line from the tip through (fx, 0) meets x = 0
      if (Math.abs(y) < 40) {
        const hit: [number, number] = [0, y];
        rays.push([{ a: tip, b: hit, virtual: false }, ...out(hit, [sx, 0])]);
      }
    }
  }
  return rays;
}
