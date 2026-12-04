"use client";

import { useEffect, useRef } from "react";
import { Tex } from "./Tex";

/**
 * A number that changes every frame. Writes textContent directly from its own
 * rAF loop instead of re-rendering React 60 times a second.
 */
export function LiveNumber({
  get,
  digits = 2,
  unit,
  className = "",
}: {
  get: () => number;
  digits?: number;
  unit?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const getRef = useRef(get);
  useEffect(() => {
    getRef.current = get;
  });
  useEffect(() => {
    let raf = 0;
    let prev = "";
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const v = getRef.current();
      // Avoid "-0.00"
      const s = (Math.abs(v) < 0.5 * 10 ** -digits ? 0 : v).toFixed(digits);
      if (s !== prev && ref.current) {
        ref.current.textContent = s;
        prev = s;
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [digits]);
  return (
    <span className={`num ${className}`}>
      <span ref={ref}>{(0).toFixed(digits)}</span>
      {unit && <span className="ml-1 text-muted">{unit}</span>}
    </span>
  );
}

/** Labelled readout row: symbol, name, live value. */
export function Readout({
  symbol,
  label,
  get,
  unit,
  digits,
  accent,
}: {
  symbol: string;
  label: string;
  get: () => number;
  unit?: string;
  digits?: number;
  accent?: "accent" | "second";
}) {
  const color = accent === "accent" ? "text-accent-text" : accent === "second" ? "text-second-text" : "";
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-rule py-2">
      <span className="flex items-baseline gap-2">
        <Tex className={`text-small ${color}`}>{symbol}</Tex>
        <span className="label-caps text-faint">{label}</span>
      </span>
      <LiveNumber get={get} unit={unit} digits={digits} className="text-small" />
    </div>
  );
}
