"use client";

import type { Quantity } from "@/lib/tokens";
import { Toggle } from "./Toggle";

export type LayerItem<L extends string> = {
  key: L;
  label: string;
  quantity?: Quantity;
  dashed?: boolean;
};

/** Show / hide layers of a simulation: vectors, components, field lines, graphs… */
export function LayerSwitch<L extends string>({
  items,
  value,
  onChange,
  title = "Show",
}: {
  items: LayerItem<L>[];
  value: Record<L, boolean>;
  onChange: (key: L, on: boolean) => void;
  title?: string;
}) {
  return (
    <fieldset className="grid">
      <legend className="label-caps mb-1 text-faint">{title}</legend>
      <div className="divide-y divide-rule">
        {items.map((it) => (
          <Toggle
            key={it.key}
            label={it.label}
            quantity={it.quantity}
            dashed={it.dashed}
            checked={value[it.key]}
            onChange={(on) => onChange(it.key, on)}
          />
        ))}
      </div>
    </fieldset>
  );
}
