"use client";

import { SLOW_MO } from "@/lib/sim/store";

/** Play / pause, slow motion and reset. Present on every simulation. */
export function SimControls({
  playing,
  slowMo,
  onTogglePlay,
  onSlowMo,
  onReset,
}: {
  playing: boolean;
  slowMo: boolean;
  onTogglePlay: () => void;
  onSlowMo: (on: boolean) => void;
  onReset: () => void;
}) {
  const btn =
    "label-caps flex h-9 items-center justify-center gap-2 border border-rule-strong px-3 transition-colors hover:border-fg";
  return (
    <div className="grid grid-cols-3 gap-2" role="group" aria-label="Simulation controls">
      <button type="button" className={btn} onClick={onTogglePlay} aria-keyshortcuts="Space">
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
          {playing ? (
            <path d="M2 1h2v8H2zM6 1h2v8H6z" fill="currentColor" />
          ) : (
            <path d="M2 1l7 4-7 4z" fill="currentColor" />
          )}
        </svg>
        {playing ? "Pause" : "Play"}
      </button>
      <button
        type="button"
        className={`${btn} ${slowMo ? "border-fg bg-fg text-bg" : ""}`}
        aria-pressed={slowMo}
        onClick={() => onSlowMo(!slowMo)}
        aria-keyshortcuts="S"
      >
        <span className="num normal-case">{SLOW_MO}×</span> Slow
      </button>
      <button type="button" className={btn} onClick={onReset} aria-keyshortcuts="R">
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
          <path d="M8.5 5A3.5 3.5 0 1 1 5 1.5h2" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <path d="M6 0l2 1.5L6 3z" fill="currentColor" />
        </svg>
        Reset
      </button>
    </div>
  );
}
