"use client";

import { useEffect, useRef } from "react";

export type EnergyBar = { key: string; label: string; symbol: string; tone: "accent" | "second" | "fg" };

/**
 * Horizontal energy bars, updated per frame without React renders.
 * `get` returns the values in joules; `max` sets the full-scale value.
 */
export function EnergyBars({
  bars,
  get,
  max,
  unit = "J",
}: {
  bars: EnergyBar[];
  get: () => Record<string, number>;
  max: () => number;
  unit?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const fns = useRef({ get, max });
  useEffect(() => {
    fns.current = { get, max };
  });
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const el = root.current;
      if (!el) return;
      const v = fns.current.get();
      const m = Math.max(fns.current.max(), 1e-9);
      for (const b of bars) {
        const fill = el.querySelector<HTMLElement>(`[data-bar="${b.key}"]`);
        const txt = el.querySelector<HTMLElement>(`[data-val="${b.key}"]`);
        const val = v[b.key] ?? 0;
        if (fill) fill.style.transform = `scaleX(${Math.min(1, Math.max(0, val / m))})`;
        if (txt) txt.textContent = val.toFixed(2);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [bars]);

  const toneClass = { accent: "bg-accent", second: "bg-second", fg: "bg-fg" };
  return (
    <div ref={root} className="grid gap-2" role="group" aria-label="Energy">
      {bars.map((b) => (
        <div key={b.key} className="grid grid-cols-[88px_1fr_64px] items-center gap-4">
          <span className="label-caps text-muted">{b.label}</span>
          <span className="relative h-2 bg-rule">
            <span
              data-bar={b.key}
              className={`absolute inset-0 origin-left ${toneClass[b.tone]}`}
              style={{ transform: "scaleX(0)" }}
            />
          </span>
          <span className="num text-right text-micro">
            <span data-val={b.key}>0.00</span>
            <span className="ml-1 text-faint">{unit}</span>
          </span>
        </div>
      ))}
    </div>
  );
}
