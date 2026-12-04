"use client";

import { useState } from "react";
import { RichText } from "./Tex";
import { NumericAnswer } from "./NumericAnswer";
import { Button } from "./Button";

export type McqQuestion = {
  type: "mcq";
  prompt: string;
  options: string[];
  /** Index of the correct option */
  answer: number;
  explain: string;
};
export type NumericalQuestion = {
  type: "numerical";
  prompt: string;
  answer: number;
  unit?: string;
  /** Relative tolerance, default 0.02 */
  tolerance?: number;
  explain: string;
};
export type Question = McqQuestion | NumericalQuestion;

/**
 * Short check at the end of a chapter. Feedback is instant and always
 * explains the answer, right or wrong.
 */
export function QuickCheck({
  questions,
  onComplete,
}: {
  questions: Question[];
  onComplete?: (score: number, total: number) => void;
}) {
  const [results, setResults] = useState<(boolean | null)[]>(() => questions.map(() => null));
  const answered = results.filter((r) => r !== null).length;
  const score = results.filter(Boolean).length;
  const done = answered === questions.length;

  const record = (i: number, ok: boolean) =>
    setResults((prev) => {
      if (prev[i] !== null) return prev;
      const next = [...prev];
      next[i] = ok;
      if (next.every((r) => r !== null)) onComplete?.(next.filter(Boolean).length, next.length);
      return next;
    });

  return (
    <div className="grid gap-0">
      <ol className="grid">
        {questions.map((q, i) => (
          <li key={i} className="grid gap-4 border-t border-rule py-8 md:grid-cols-[64px_1fr]">
            <span className="num text-small text-faint">Q{i + 1}</span>
            <div className="grid gap-4">
              <p className="max-w-[60ch] font-serif text-h5">
                <RichText>{q.prompt}</RichText>
              </p>
              {q.type === "mcq" ? (
                <Mcq q={q} locked={results[i] !== null} onAnswer={(ok) => record(i, ok)} />
              ) : (
                <Numerical q={q} onAnswer={(ok) => record(i, ok)} />
              )}
            </div>
          </li>
        ))}
      </ol>
      <div className="flex items-baseline justify-between border-t border-fg py-4" aria-live="polite">
        <span className="label-caps text-muted">
          {done ? "Score" : `${answered} of ${questions.length} answered`}
        </span>
        <span className="num text-h4">
          {score}
          <span className="text-faint">/{questions.length}</span>
        </span>
      </div>
      {done && (
        <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setResults(questions.map(() => null))}>
          Try again
        </Button>
      )}
    </div>
  );
}

function Mcq({ q, locked, onAnswer }: { q: McqQuestion; locked: boolean; onAnswer: (ok: boolean) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const isLocked = locked && picked !== null;
  return (
    <div className="grid gap-4">
      <div role="radiogroup" className="grid gap-px border border-rule bg-rule sm:grid-cols-2">
        {q.options.map((opt, j) => {
          const chosen = picked === j;
          const correct = j === q.answer;
          const state = !isLocked ? "idle" : correct ? "correct" : chosen ? "wrong" : "idle";
          return (
            <button
              key={j}
              type="button"
              role="radio"
              aria-checked={chosen}
              disabled={isLocked}
              onClick={() => {
                setPicked(j);
                onAnswer(correct);
              }}
              className={`flex items-baseline gap-4 bg-bg p-4 text-left text-body transition-colors ${
                !isLocked ? "hover:bg-surface" : ""
              } ${state === "correct" ? "text-second-text" : state === "wrong" ? "text-accent-text line-through decoration-1" : ""} ${
                isLocked && state === "idle" ? "text-faint" : ""
              }`}
            >
              <span className="num text-micro text-faint">{String.fromCharCode(65 + j)}</span>
              <RichText>{opt}</RichText>
              {state === "correct" && <span className="label-caps ml-auto">Answer</span>}
            </button>
          );
        })}
      </div>
      {isLocked && <Explain ok={picked === q.answer} text={q.explain} />}
    </div>
  );
}

function Numerical({ q, onAnswer }: { q: NumericalQuestion; onAnswer: (ok: boolean) => void }) {
  const [tried, setTried] = useState<boolean | null>(null);
  return (
    <div className="grid gap-2">
      <NumericAnswer
        answer={q.answer}
        unit={q.unit}
        tolerance={q.tolerance}
        onResult={(r) => {
          if (r === "invalid") return;
          const ok = r === "correct";
          // The first real attempt is the one that scores.
          if (tried === null) onAnswer(ok);
          setTried(ok);
        }}
      />
      {tried !== null && <Explain ok={tried} text={q.explain} />}
    </div>
  );
}

function Explain({ ok, text }: { ok: boolean; text: string }) {
  return (
    <div className={`border-l-2 pl-4 ${ok ? "border-second" : "border-accent"}`}>
      <span className={`label-caps ${ok ? "text-second-text" : "text-accent-text"}`}>{ok ? "Correct" : "Why"}</span>
      <p className="mt-1 max-w-[60ch] text-small text-muted">
        <RichText>{text}</RichText>
      </p>
    </div>
  );
}
