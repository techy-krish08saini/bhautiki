"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/motion";

/**
 * A deep-space background, drawn once per screen size and moved on scroll.
 *
 * Layers, back to front, each drifting slower than the page (parallax):
 *   0. the Milky Way band, dust lanes and faint emission nebulae (does not repeat)
 *   1–3. star fields of increasing brightness, tiled seamlessly so they can scroll forever
 *
 * Stars are coloured by spectral class (O/B blue through M orange-red) in roughly
 * the proportions seen by eye, and their brightness follows a steep power law:
 * many faint stars, very few bright ones. Everything is kept dim enough that
 * text on top keeps WCAG AA contrast.
 */

const SPECTRAL: [string, number][] = [
  ["#9bb0ff", 0.03], // O, B
  ["#aabfff", 0.07], // B, A
  ["#cad7ff", 0.12], // A
  ["#f8f7ff", 0.2], // F
  ["#fff4ea", 0.22], // G
  ["#ffd2a1", 0.22], // K
  ["#ffb46b", 0.14], // M
];

/** Deterministic random numbers, so the sky is the same on every visit. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function spectral(r: number) {
  let acc = 0;
  for (const [c, w] of SPECTRAL) {
    acc += w;
    if (r <= acc) return c;
  }
  return SPECTRAL[SPECTRAL.length - 1][0];
}

/** Box–Muller normal deviate. */
const gauss = (rand: () => number) => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand());

function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a.toFixed(3)})`;
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, mag: number, color: string, dpr: number) {
  // mag in [0, 1]: 1 is the brightest star on the sky.
  const core = (0.7 + 1.5 * mag ** 2) * dpr;
  const alpha = 0.32 + 0.68 * mag ** 1.2;
  if (mag > 0.55) {
    const halo = core * (3 + 6 * mag);
    const g = ctx.createRadialGradient(x, y, 0, x, y, halo);
    g.addColorStop(0, hexA(color, 0.35 * alpha));
    g.addColorStop(0.25, hexA(color, 0.08 * alpha));
    g.addColorStop(1, hexA(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - halo, y - halo, halo * 2, halo * 2);
  }
  if (mag > 0.93) {
    // Faint diffraction spikes, as a telescope would show on the brightest stars.
    const len = core * 14;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const g = ctx.createLinearGradient(x - dx * len, y - dy * len, x + dx * len, y + dy * len);
      g.addColorStop(0, hexA(color, 0));
      g.addColorStop(0.5, hexA(color, 0.28));
      g.addColorStop(1, hexA(color, 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = 0.6 * dpr;
      ctx.beginPath();
      ctx.moveTo(x - dx * len, y - dy * len);
      ctx.lineTo(x + dx * len, y + dy * len);
      ctx.stroke();
    }
  }
  ctx.fillStyle = hexA(color, alpha);
  if (core < 1.3 * dpr) ctx.fillRect(x - core / 2, y - core / 2, core, core);
  else {
    ctx.beginPath();
    ctx.arc(x, y, core / 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A seamless tile of stars: anything near an edge is drawn again on the opposite edge. */
function starTile(w: number, h: number, dpr: number, count: number, magRange: [number, number], seed: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const ctx = c.getContext("2d")!;
  const rand = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = rand() * c.width;
    const y = rand() * c.height;
    // Steep power law: most stars sit at the faint end of the layer's range.
    const mag = magRange[0] + (magRange[1] - magRange[0]) * rand() ** 4;
    const color = spectral(rand());
    // Draw again across any edge it is close to, so the tile repeats without seams.
    const pad = 40 * dpr;
    const oxs = [0, ...(x < pad ? [c.width] : []), ...(x > c.width - pad ? [-c.width] : [])];
    const oys = [0, ...(y < pad ? [c.height] : []), ...(y > c.height - pad ? [-c.height] : [])];
    for (const ox of oxs) for (const oy of oys) drawStar(ctx, x + ox, y + oy, mag, color, dpr);
  }
  return c;
}

/** The Milky Way: a soft band of light, dark dust lanes, dense faint stars, two faint nebulae. */
function galaxy(w: number, h: number, dpr: number, scale: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const ctx = c.getContext("2d")!;
  const rand = rng(7);
  const W = c.width, H = c.height;
  // Band from lower left to upper right.
  const ax = -0.1 * W, ay = 0.78 * H, bx = 1.1 * W, by = 0.22 * H;
  const len = Math.hypot(bx - ax, by - ay);
  const nx = -(by - ay) / len, ny = (bx - ax) / len; // unit normal
  const sigma = 0.075 * Math.min(W, H * 0.7);
  const along = (t: number, off: number): [number, number] => [ax + (bx - ax) * t + nx * off, ay + (by - ay) * t + ny * off];

  // Diffuse glow: many faint, wide blobs, warmer at the core.
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 1600 * scale; i++) {
    const t = rand();
    const off = gauss(rand) * sigma;
    const [x, y] = along(t, off);
    const r = (18 + rand() * 50) * dpr;
    const core = Math.exp(-((off / sigma) ** 2));
    const warm = 0.5 + 0.5 * Math.sin(t * Math.PI); // brighter, warmer towards the middle of the screen
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${200 + 40 * warm},${195 + 20 * warm},${215 - 25 * warm},${(0.008 + 0.012 * core * warm).toFixed(4)})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Emission nebulae: hydrogen red and a reflection blue, very faint.
  for (const [t, off, col, rad] of [
    [0.32, 0.6, "196,106,90", 160],
    [0.71, -0.9, "120,150,210", 200],
  ] as const) {
    const [x, y] = along(t, off * sigma);
    for (let i = 0; i < 40 * scale; i++) {
      const px = x + gauss(rand) * rad * 0.35 * dpr, py = y + gauss(rand) * rad * 0.25 * dpr;
      const r = (20 + rand() * 60) * dpr;
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(${col},0.018)`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    }
  }
  // Dense faint stars that make up the band.
  ctx.globalCompositeOperation = "source-over";
  for (let i = 0; i < 14000 * scale; i++) {
    const [x, y] = along(rand(), gauss(rand) * sigma * 0.85);
    drawStar(ctx, x, y, 0.22 * rand() ** 3, spectral(rand()), dpr * 0.8);
  }
  // Dust lanes: dark filaments that cut through the middle of the band.
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 520 * scale; i++) {
    const t = rand();
    const wobble = Math.sin(t * 9) * 0.25 + Math.sin(t * 23) * 0.1;
    const [x, y] = along(t, (wobble + gauss(rand) * 0.18) * sigma);
    const r = (10 + rand() * 34) * dpr;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(0,0,0,0.11)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return c;
}

/** Layer depths: how fast each moves relative to the page (0 = fixed, 1 = with the page). */
const DEPTH = { galaxy: 0.015, far: 0.03, mid: 0.06, near: 0.11 };

export function Starfield() {
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let cancelled = false;
    let raf = 0;
    const urls: string[] = [];
    const layers: { node: HTMLElement; depth: number; tile: number }[] = [];

    const build = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      // A window with no size yet (a tab opening in the background) would make the
      // gradients non-finite and throw; the resize handler builds once it has a size.
      if (w < 1 || h < 1) return;
      const small = w < 768;
      const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2);
      const scale = small ? 0.5 : 1;
      const area = (w * h) / (1440 * 900);
      el.replaceChildren();
      layers.length = 0;
      urls.splice(0).forEach((u) => URL.revokeObjectURL(u));

      // The galaxy is taller than the screen so it can drift without showing an edge.
      const gH = h * 1.4;
      const g = galaxy(w, gH, dpr, scale);
      g.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${gH}px;will-change:transform`;
      el.appendChild(g);
      layers.push({ node: g, depth: DEPTH.galaxy, tile: 0 });

      const tiles: [number, [number, number], number, number][] = [
        [Math.round(2200 * area * scale), [0, 0.4], 11, DEPTH.far],
        [Math.round(520 * area * scale), [0.3, 0.75], 23, DEPTH.mid],
        [Math.round(45 * area * scale + 6), [0.55, 1], 37, DEPTH.near],
      ];
      for (const [count, range, seed, depth] of tiles) {
        const tile = starTile(w, h, dpr, count, range, seed);
        tile.toBlob((blob) => {
          if (cancelled || !blob) return;
          const url = URL.createObjectURL(blob);
          urls.push(url);
          const d = document.createElement("div");
          d.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${h * 2}px;background:url(${url}) 0 0 / ${w}px ${h}px repeat;will-change:transform`;
          el.appendChild(d);
          layers.push({ node: d, depth, tile: h });
          place(window.scrollY, true);
        });
      }
    };

    let last = -1;
    const place = (y: number, force = false) => {
      if (!force && y === last) return;
      last = y;
      for (const l of layers) {
        const shift = reduced ? 0 : y * l.depth;
        // Tiled layers wrap around; the galaxy just drifts, up to its extra height.
        const ty = l.tile ? -(shift % l.tile) : -Math.min(shift, window.innerHeight * 0.4);
        l.node.style.transform = `translate3d(0,${ty.toFixed(1)}px,0)`;
      }
    };

    const loop = () => {
      raf = requestAnimationFrame(loop);
      place(window.scrollY);
    };

    const idle = (cb: () => void) =>
      "requestIdleCallback" in window ? (window as Window & { requestIdleCallback: (cb: () => void) => number }).requestIdleCallback(cb) : setTimeout(cb, 1);
    idle(() => {
      if (cancelled) return;
      build();
      place(window.scrollY, true);
      el.style.opacity = "1";
    });
    raf = requestAnimationFrame(loop);

    let resizeTimer: ReturnType<typeof setTimeout>;
    let lastW = window.innerWidth;
    const onResize = () => {
      // Phones resize the viewport height when the address bar hides; only rebuild on width changes.
      if (Math.abs(window.innerWidth - lastW) < 2) return;
      lastW = window.innerWidth;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        build();
        place(window.scrollY, true);
      }, 250);
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [reduced]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-ink">
      <div ref={root} className="absolute inset-0 opacity-0 transition-opacity duration-[1.6s] ease-out-3" />
      {/* Vignette: space is darkest at the edges of view */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,transparent_40%,rgba(5,6,9,0.55)_100%)]" />
    </div>
  );
}
