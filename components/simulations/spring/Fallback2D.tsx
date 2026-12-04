"use client";

import { useEffect, useRef } from "react";
import type { SpringState } from "./model";
import type { SpringLayers } from "./Scene";

/** 2D SVG version of the spring scene for devices without WebGL. */
export function SpringFallback({ live, layers }: { live: SpringState; layers: SpringLayers }) {
  const block = useRef<SVGGElement>(null);
  const spring = useRef<SVGPolylineElement>(null);
  const vArrow = useRef<SVGLineElement>(null);
  const fArrow = useRef<SVGLineElement>(null);

  useEffect(() => {
    let raf = 0;
    const PX = 300; // px per metre
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const bx = 300 + live.x * PX;
      block.current?.setAttribute("transform", `translate(${bx} 0)`);
      const pts: string[] = [];
      const x0 = 30, x1 = bx - 25, n = 22;
      for (let i = 0; i <= n; i++) {
        const xs = x0 + ((x1 - x0) * i) / n;
        const ys = 150 + (i === 0 || i === n ? 0 : i % 2 ? -12 : 12);
        pts.push(`${xs},${ys}`);
      }
      spring.current?.setAttribute("points", pts.join(" "));
      vArrow.current?.setAttribute("x1", String(bx));
      vArrow.current?.setAttribute("x2", String(bx + live.v * 60));
      fArrow.current?.setAttribute("x1", String(bx));
      fArrow.current?.setAttribute("x2", String(bx + live.F * 4));
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [live]);

  return (
    <svg viewBox="0 0 600 220" className="h-full w-full" aria-hidden>
      <defs>
        <marker id="sf-v" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M0 0L8 4L0 8z" fill="var(--cobalt)" />
        </marker>
        <marker id="sf-f" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M0 0L8 4L0 8z" fill="var(--vermilion)" />
        </marker>
      </defs>
      <line x1="20" y1="175" x2="580" y2="175" stroke="var(--plate-muted)" />
      <rect x="20" y="100" width="10" height="75" fill="var(--plate-rule)" />
      <line x1="300" y1="80" x2="300" y2="185" stroke="var(--plate-muted)" strokeDasharray="3 3" />
      <polyline ref={spring} fill="none" stroke="var(--paper)" strokeWidth="1.5" />
      <g ref={block}>
        <rect x="-25" y="125" width="50" height="50" fill="var(--ink)" stroke="var(--paper)" />
      </g>
      {layers.velocity && <line ref={vArrow} y1="105" y2="105" stroke="var(--cobalt)" strokeWidth="2" markerEnd="url(#sf-v)" />}
      {layers.force && <line ref={fArrow} y1="150" y2="150" stroke="var(--vermilion)" strokeWidth="2.5" markerEnd="url(#sf-f)" />}
    </svg>
  );
}
