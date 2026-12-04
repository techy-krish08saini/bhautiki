"use client";

import { useEffect, useRef } from "react";
import type { Series } from "@/lib/sim/series";
import type { Quantity } from "@/lib/tokens";
import { QuantitySwatch } from "./QuantitySwatch";

type Style = { quantity?: Quantity; dashed?: boolean; label: string };
export type GraphLine = Style & { series: Series };
export type GraphCurve = Style & { f: (x: number) => number; samples?: number };

type Axis = {
  label: string;
  unit?: string;
  /** Fixed domain. Omit for auto (y) or full data range (x). */
  domain?: [number, number];
};

const cssVarFor: Record<Quantity, string> = {
  force: "--vermilion",
  acceleration: "--vermilion",
  velocity: "--cobalt",
  field: "--fg",
  position: "--fg",
  neutral: "--fg-muted",
};

/** "Nice" tick spacing: 1, 2 or 5 × 10^n */
function niceStep(range: number, target = 5) {
  const raw = range / target;
  const p = 10 ** Math.floor(Math.log10(raw || 1));
  const n = raw / p;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * p;
}

function fmt(v: number, step: number) {
  const d = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  return (Math.abs(v) < step / 1e6 ? 0 : v).toFixed(d);
}

/**
 * A graph drawn on canvas from its own rAF loop. Lines come from Series ring
 * buffers (live data), curves from functions (theory). Redraws only when data,
 * size or theme changes.
 */
export function LiveGraph({
  lines = [],
  curves = [],
  x,
  y,
  window: win,
  marker,
  height = 200,
  ariaLabel,
  redrawKey,
}: {
  lines?: GraphLine[];
  curves?: GraphCurve[];
  x: Axis;
  y: Axis;
  /** For time graphs: show only the last `window` units of x */
  window?: number;
  /** A highlighted point, e.g. the current state on a theory curve */
  marker?: () => [number, number] | null;
  height?: number;
  ariaLabel: string;
  /** Change this when curve functions change (e.g. a param moved) */
  redrawKey?: string | number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const props = useRef({ lines, curves, x, y, win, marker });
  useEffect(() => {
    props.current = { lines, curves, x, y, win, marker };
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let raf = 0;
    let visible = true;
    let sig = "";
    let colors: Record<string, string> = {};
    let themeSig = "";

    const readColors = () => {
      const cs = getComputedStyle(document.documentElement);
      const get = (n: string) => cs.getPropertyValue(n).trim();
      colors = {
        "--fg": get("--fg"),
        "--fg-muted": get("--fg-muted"),
        "--fg-faint": get("--fg-faint"),
        "--rule": get("--rule"),
        "--vermilion": get("--vermilion"),
        "--cobalt": get("--cobalt"),
        "--accent": get("--accent"),
        mono: get("--font-jetbrains") || "monospace",
      };
      themeSig = document.documentElement.dataset.theme ?? "";
    };
    readColors();
    const mo = new MutationObserver(() => {
      readColors();
      sig = "";
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);

    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (!visible) return;
      const { lines, curves, x, y, win, marker } = props.current;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const m = marker?.();
      const nextSig = [
        w,
        h,
        themeSig,
        redrawKey,
        lines.map((l) => l.series.version).join(","),
        m ? `${m[0].toFixed(4)},${m[1].toFixed(4)}` : "",
      ].join("|");
      if (nextSig === sig) return;
      sig = nextSig;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
      if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // ---- domains
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const l of lines) {
        l.series.forEach((a) => {
          if (a < x0) x0 = a;
          if (a > x1) x1 = a;
        });
      }
      if (x.domain) [x0, x1] = x.domain;
      if (win !== undefined) {
        x1 = Math.max(x1 === -Infinity ? 0 : x1, win);
        x0 = x1 - win;
      }
      if (!isFinite(x0) || !isFinite(x1) || x1 - x0 < 1e-9) [x0, x1] = [0, 1];

      if (y.domain) [y0, y1] = y.domain;
      else {
        for (const l of lines)
          l.series.forEach((a, b) => {
            if (a < x0) return;
            if (b < y0) y0 = b;
            if (b > y1) y1 = b;
          });
        for (const c of curves) {
          const n = c.samples ?? 120;
          for (let i = 0; i <= n; i++) {
            const v = c.f(x0 + ((x1 - x0) * i) / n);
            if (!isFinite(v)) continue;
            if (v < y0) y0 = v;
            if (v > y1) y1 = v;
          }
        }
        if (!isFinite(y0) || !isFinite(y1)) [y0, y1] = [-1, 1];
        y0 = Math.min(y0, 0);
        y1 = Math.max(y1, 0);
        if (y1 - y0 < 1e-9) [y0, y1] = [y0 - 1, y1 + 1];
        const st = niceStep(y1 - y0, 4);
        y0 = Math.floor(y0 / st - 1e-9) * st;
        y1 = Math.ceil(y1 / st + 1e-9) * st;
      }

      const padL = 44, padR = 12, padT = 12, padB = 28;
      const pw = w - padL - padR;
      const ph = h - padT - padB;
      const sx = (v: number) => padL + ((v - x0) / (x1 - x0)) * pw;
      const sy = (v: number) => padT + (1 - (v - y0) / (y1 - y0)) * ph;

      // ---- grid and ticks
      ctx.font = `10px ${colors.mono}`;
      ctx.lineWidth = 1;
      ctx.textBaseline = "middle";
      const ys = niceStep(y1 - y0, 4);
      ctx.textAlign = "right";
      for (let v = Math.ceil(y0 / ys) * ys; v <= y1 + ys * 1e-6; v += ys) {
        const py = Math.round(sy(v)) + 0.5;
        ctx.strokeStyle = colors["--rule"];
        ctx.beginPath();
        ctx.moveTo(padL, py);
        ctx.lineTo(w - padR, py);
        ctx.stroke();
        ctx.fillStyle = colors["--fg-muted"];
        ctx.fillText(fmt(v, ys), padL - 8, py);
      }
      const xs = niceStep(x1 - x0, Math.max(2, Math.floor(pw / 80)));
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (let v = Math.ceil(x0 / xs) * xs; v <= x1 + xs * 1e-6; v += xs) {
        const px = Math.round(sx(v)) + 0.5;
        ctx.strokeStyle = colors["--rule"];
        ctx.beginPath();
        ctx.moveTo(px, h - padB);
        ctx.lineTo(px, h - padB + 4);
        ctx.stroke();
        ctx.fillStyle = colors["--fg-muted"];
        ctx.fillText(fmt(v, xs), px, h - padB + 8);
      }
      // zero line, stronger
      if (y0 < 0 && y1 > 0) {
        ctx.strokeStyle = colors["--fg-faint"];
        const pz = Math.round(sy(0)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(padL, pz);
        ctx.lineTo(w - padR, pz);
        ctx.stroke();
      }
      // axis
      ctx.strokeStyle = colors["--fg"];
      ctx.beginPath();
      ctx.moveTo(padL + 0.5, padT);
      ctx.lineTo(padL + 0.5, h - padB + 0.5);
      ctx.lineTo(w - padR, h - padB + 0.5);
      ctx.stroke();

      // ---- data
      ctx.save();
      ctx.beginPath();
      ctx.rect(padL, padT - 2, pw, ph + 4);
      ctx.clip();
      const stroke = (s: Style) => {
        ctx.strokeStyle = colors[cssVarFor[s.quantity ?? "position"]];
        ctx.lineWidth = 1.75;
        ctx.setLineDash(s.dashed ? [4, 3] : []);
      };
      for (const c of curves) {
        stroke(c);
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        const n = c.samples ?? 160;
        let pen = false;
        for (let i = 0; i <= n; i++) {
          const xv = x0 + ((x1 - x0) * i) / n;
          const yv = c.f(xv);
          if (!isFinite(yv)) {
            pen = false;
            continue;
          }
          if (pen) ctx.lineTo(sx(xv), sy(yv));
          else ctx.moveTo(sx(xv), sy(yv));
          pen = true;
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      for (const l of lines) {
        stroke(l);
        ctx.beginPath();
        let first = true;
        l.series.forEach((a, b) => {
          if (a < x0) return;
          if (first) ctx.moveTo(sx(a), sy(b));
          else ctx.lineTo(sx(a), sy(b));
          first = false;
        });
        ctx.stroke();
      }
      ctx.setLineDash([]);
      if (m) {
        ctx.fillStyle = colors["--accent"];
        ctx.beginPath();
        ctx.arc(sx(m[0]), sy(m[1]), 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      mo.disconnect();
      io.disconnect();
    };
  }, [redrawKey]);

  const legend = [...lines, ...curves];
  return (
    <figure className="grid gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <span className="label-caps text-muted">
          {y.label}
          {y.unit && <span className="num ml-1 normal-case text-faint">/ {y.unit}</span>}
        </span>
        {legend.length > 1 && (
          <ul className="flex flex-wrap gap-4">
            {legend.map((l) => (
              <li key={l.label} className="flex items-center gap-2 text-micro text-muted">
                <QuantitySwatch quantity={l.quantity ?? "position"} dashed={l.dashed} width={14} />
                {l.label}
              </li>
            ))}
          </ul>
        )}
      </div>
      <canvas ref={canvasRef} role="img" aria-label={ariaLabel} style={{ width: "100%", height }} />
      <figcaption className="label-caps text-right text-muted">
        {x.label}
        {x.unit && <span className="num ml-1 normal-case text-faint">/ {x.unit}</span>}
      </figcaption>
    </figure>
  );
}
