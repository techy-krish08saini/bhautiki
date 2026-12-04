"use client";

import { forwardRef, type KeyboardEvent, type ReactNode } from "react";
import type { Params, SimStore } from "@/lib/sim/store";
import { SimControls } from "./SimControls";

/**
 * Standard layout for an interactive lab: the scene plate on the left,
 * controls on the right, graphs and formula underneath.
 *
 * Keyboard (when focus is inside the lab): Space play/pause · S slow motion · R reset.
 */
export const LabFrame = forwardRef<
  HTMLDivElement,
  {
    title: string;
    store: SimStore<Params, string>;
    scene: ReactNode;
    controls: ReactNode;
    readouts?: ReactNode;
    below?: ReactNode;
  }
>(function LabFrame({ title, store, scene, controls, readouts, below }, ref) {
  const playing = store((s) => s.playing);
  const slowMo = store((s) => s.slowMo);

  const onKey = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "INPUT" && (e.target as HTMLInputElement).type !== "range") return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const s = store.getState();
    if (e.key === " " && tag !== "BUTTON") {
      e.preventDefault();
      s.togglePlaying();
    } else if (e.key === "s" || e.key === "S") s.setSlowMo(!s.slowMo);
    else if (e.key === "r" || e.key === "R") s.reset();
  };

  return (
    <section
      ref={ref}
      aria-label={`Interactive lab: ${title}`}
      onKeyDown={onKey}
      className="editorial-grid gap-y-8"
    >
      <div className="col-span-12 lg:col-span-8">{scene}</div>
      <aside className="col-span-12 grid content-start gap-8 lg:col-span-4">
        <div className="flex items-baseline justify-between border-t border-fg pt-4">
          <h3 className="label-caps font-sans text-fg">Lab · {title}</h3>
          <span className="label-caps hidden text-faint lg:inline">Space · S · R</span>
        </div>
        {controls}
        <SimControls
          playing={playing}
          slowMo={slowMo}
          onTogglePlay={() => store.getState().togglePlaying()}
          onSlowMo={(on) => store.getState().setSlowMo(on)}
          onReset={() => store.getState().reset()}
        />
        {readouts && <div className="grid">{readouts}</div>}
      </aside>
      {below && <div className="col-span-12">{below}</div>}
    </section>
  );
});
