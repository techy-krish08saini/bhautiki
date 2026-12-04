"use client";

/** A labelled group of mutually exclusive options, drawn as a grid of buttons. */
export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
  columns = 2,
}: {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
  columns?: 2 | 3 | 4;
}) {
  const cols = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" }[columns];
  return (
    <fieldset className="grid gap-2">
      <legend className="label-caps mb-1 text-faint">{label}</legend>
      <div role="radiogroup" aria-label={label} className={`grid ${cols} gap-px border border-rule bg-rule`}>
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={value === o.id}
            onClick={() => onChange(o.id)}
            className={`min-h-10 px-3 py-2 text-left text-small transition-colors ${value === o.id ? "bg-fg text-bg" : "bg-bg text-muted hover:text-fg"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
