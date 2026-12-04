"use client";

import { useState } from "react";
import { RichText } from "./Tex";
import { NumericAnswer } from "./NumericAnswer";
import { Derivation, type DerivationStep } from "./Derivation";
import { Button } from "./Button";

/** "Try it yourself": a numerical with instant feedback, a hint, then the full solution. */
export function TryIt({
  prompt,
  given,
  answer,
  unit,
  tolerance,
  hint,
  solution,
}: {
  prompt: string;
  /** e.g. ["$u = 20$ m/s", "$\\theta = 30°$"] */
  given?: string[];
  answer: number;
  unit?: string;
  tolerance?: number;
  hint?: string;
  solution: DerivationStep[];
}) {
  const [showHint, setShowHint] = useState(false);
  const [showSol, setShowSol] = useState(false);
  const [wrongs, setWrongs] = useState(0);
  return (
    <div className="grid gap-6 border-t border-fg pt-6">
      <span className="label-caps text-accent-text">Try it yourself</span>
      <p className="max-w-[60ch] font-serif text-h5">
        <RichText>{prompt}</RichText>
      </p>
      {given && (
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          <dt className="label-caps w-full text-faint">Given</dt>
          {given.map((g) => (
            <dd key={g} className="text-small">
              <RichText>{g}</RichText>
            </dd>
          ))}
        </dl>
      )}
      <NumericAnswer
        answer={answer}
        unit={unit}
        tolerance={tolerance}
        onResult={(r) => {
          if (r === "wrong") setWrongs((n) => n + 1);
          if (r === "correct") setShowSol(true);
        }}
      />
      <div className="flex flex-wrap gap-2">
        {hint && !showHint && (
          <Button size="sm" onClick={() => setShowHint(true)}>
            Hint
          </Button>
        )}
        {!showSol && wrongs >= 1 && (
          <Button size="sm" variant="ghost" onClick={() => setShowSol(true)}>
            Show solution
          </Button>
        )}
      </div>
      {showHint && hint && (
        <p className="max-w-[60ch] border-l-2 border-rule-strong pl-4 text-small text-muted">
          <RichText>{hint}</RichText>
        </p>
      )}
      {showSol && <Derivation title="Solution" steps={solution} />}
    </div>
  );
}
