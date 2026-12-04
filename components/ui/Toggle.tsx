"use client";

import type { Quantity } from "@/lib/tokens";
import { QuantitySwatch } from "./QuantitySwatch";

/** A switch. Square track, no pill. */
export function Toggle({
  label,
  checked,
  onChange,
  quantity,
  dashed,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  /** Shows the quantity's line style next to the label */
  quantity?: Quantity;
  dashed?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group flex w-full items-center justify-between gap-4 py-2 text-left"
    >
      <span className="flex items-center gap-3">
        {quantity && <QuantitySwatch quantity={quantity} dashed={dashed} />}
        <span className={`text-small transition-colors ${checked ? "text-fg" : "text-faint"}`}>
          {label}
        </span>
      </span>
      <span
        aria-hidden
        className={`relative h-3 w-6 border transition-colors duration-300 ${
          checked ? "border-fg bg-fg" : "border-rule-strong"
        }`}
      >
        <span
          className={`absolute top-[1px] h-2 w-2 transition-all duration-300 ease-out-3 ${
            checked ? "left-[13px] bg-bg" : "left-[1px] bg-rule-strong"
          }`}
        />
      </span>
    </button>
  );
}
