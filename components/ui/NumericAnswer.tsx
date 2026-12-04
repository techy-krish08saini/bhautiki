"use client";

import { useId, useState } from "react";
import { isClose, parseAnswer } from "@/lib/check";
import { Button } from "./Button";

export type NumericResult = "correct" | "wrong" | "invalid" | null;

/** Number input with a unit, checked with a relative tolerance. */
export function NumericAnswer({
  answer,
  unit,
  tolerance = 0.02,
  onResult,
  disabled,
  label = "Your answer",
}: {
  answer: number;
  unit?: string;
  tolerance?: number;
  onResult?: (r: Exclude<NumericResult, null>, value: number | null) => void;
  disabled?: boolean;
  label?: string;
}) {
  const id = useId();
  const [raw, setRaw] = useState("");
  const [result, setResult] = useState<NumericResult>(null);

  const check = () => {
    const v = parseAnswer(raw);
    const r: Exclude<NumericResult, null> = v === null ? "invalid" : isClose(v, answer, tolerance) ? "correct" : "wrong";
    setResult(r);
    onResult?.(r, v);
  };

  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="label-caps text-muted">
        {label}
      </label>
      <div className="flex flex-wrap items-stretch gap-2">
        <div
          className={`flex h-10 items-center border-b transition-colors focus-within:border-fg ${
            result === "correct" ? "border-second" : result === "wrong" ? "border-accent" : "border-rule-strong"
          }`}
        >
          <input
            id={id}
            inputMode="decimal"
            autoComplete="off"
            value={raw}
            disabled={disabled}
            onChange={(e) => {
              setRaw(e.target.value);
              setResult(null);
            }}
            onKeyDown={(e) => e.key === "Enter" && raw && check()}
            className="num w-36 bg-transparent px-1 text-lead outline-none placeholder:text-faint"
            placeholder="0.00"
            aria-describedby={`${id}-fb`}
          />
          {unit && <span className="num pr-1 text-small text-muted">{unit}</span>}
        </div>
        <Button variant="primary" onClick={check} disabled={!raw || disabled}>
          Check
        </Button>
      </div>
      <p id={`${id}-fb`} aria-live="polite" className="min-h-6 text-small">
        {result === "correct" && <span className="text-second-text">Correct.</span>}
        {result === "wrong" && <span className="text-accent-text">Not quite. Check your working and try again.</span>}
        {result === "invalid" && <span className="text-accent-text">Enter a number, e.g. 4.9 or 6.67e-11.</span>}
      </p>
    </div>
  );
}
