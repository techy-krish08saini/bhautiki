"use client";

import { useState } from "react";
import { RichText, Tex } from "./Tex";
import { Button } from "./Button";

export type DerivationStep = {
  /** The line of maths */
  tex: string;
  /** Why this step is allowed, in one short sentence */
  why: string;
};

/** A derivation revealed one step at a time. The student asks for each step. */
export function Derivation({ title, steps }: { title: string; steps: DerivationStep[] }) {
  const [shown, setShown] = useState(1);
  const done = shown >= steps.length;
  return (
    <section aria-label={`Derivation: ${title}`} className="grid gap-4">
      <h4 className="label-caps font-sans text-muted">Derivation · {title}</h4>
      <ol className="grid" aria-live="polite">
        {steps.slice(0, shown).map((s, i) => (
          <li
            key={i}
            className="grid grid-cols-[32px_1fr] gap-x-4 gap-y-1 border-t border-rule py-4 md:grid-cols-[32px_minmax(0,1.2fr)_minmax(0,1fr)] md:gap-x-8"
            style={{ animation: i === shown - 1 && i > 0 ? "derive-in 0.6s var(--ease-out-3)" : undefined }}
          >
            <span className="num pt-1 text-micro text-faint">{String(i + 1).padStart(2, "0")}</span>
            <Tex display className="overflow-x-auto [&_.katex-display]:m-0 [&_.katex-display]:text-left">
              {s.tex}
            </Tex>
            <p className="col-start-2 text-small text-muted md:col-start-3">
              <RichText>{s.why}</RichText>
            </p>
          </li>
        ))}
      </ol>
      <div className="flex gap-2 border-t border-rule pt-4">
        <Button variant="primary" size="sm" disabled={done} onClick={() => setShown((n) => n + 1)}>
          {done ? "Derivation complete" : `Next step · ${shown + 1} of ${steps.length}`}
        </Button>
        {!done && (
          <Button variant="ghost" size="sm" onClick={() => setShown(steps.length)}>
            Show all
          </Button>
        )}
      </div>
      <style>{`@keyframes derive-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>
    </section>
  );
}
