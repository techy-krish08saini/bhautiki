"use client";

import { useId } from "react";
import { Tex } from "./Tex";

export type SliderProps = {
  /** Plain-language name, e.g. "Launch angle" */
  label: string;
  /** Symbol in TeX, e.g. "\\theta" */
  symbol?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** Display unit, e.g. "m/s" or "°" */
  unit?: string;
  /** Spoken unit for screen readers, e.g. "metres per second" */
  unitSpoken?: string;
  digits?: number;
  onChange: (v: number) => void;
  hint?: string;
};

export function Slider({
  label,
  symbol,
  value,
  min,
  max,
  step = 0.01,
  unit = "",
  unitSpoken,
  digits = 2,
  onChange,
  hint,
}: SliderProps) {
  const id = useId();
  const fill = ((value - min) / (max - min)) * 100;
  const shown = value.toFixed(digits);
  return (
    <div className="grid gap-1">
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="flex items-baseline gap-2">
          <span className="label-caps text-muted">{label}</span>
          {symbol && <Tex className="text-small text-fg">{symbol}</Tex>}
        </label>
        <output htmlFor={id} className="num text-small text-fg">
          {shown}
          {unit && <span className="ml-1 text-muted">{unit}</span>}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ["--fill" as string]: `${fill}%` }}
        aria-valuetext={`${shown} ${unitSpoken ?? unit}`.trim()}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-micro text-faint">
          {hint}
        </p>
      )}
    </div>
  );
}
