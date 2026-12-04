"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { gsap, registerGsap, ScrollTrigger, useReducedMotion } from "@/lib/motion";

export type PinnedStep = { id: string; content: ReactNode };

/**
 * Scroll state shared with the scene. Mutable: read it inside useFrame.
 * - progress: 0 → 1 across all steps; each step owns an equal slice
 * - step: index of the active step
 * - stepProgress: 0 → 1 within the active step
 */
export type ScrollState = { progress: number; step: number; stepProgress: number; reduced: boolean };

/**
 * A scene that stays pinned while text steps scroll past it.
 * Each step should reveal ONE new idea in the scene.
 *
 * With reduced motion the scene does not scrub: it jumps to a fixed state
 * per step (stepProgress = 1), so each step reads as a static diagram.
 */
export function PinnedScene({
  steps,
  scene,
  sceneSide = "right",
  label,
}: {
  steps: PinnedStep[];
  /** Renders the scene. `active` is the current step index (changes rarely; safe to render from). */
  scene: (state: RefObject<ScrollState>, active: number) => ReactNode;
  sceneSide?: "left" | "right";
  /** Accessible name for the whole sequence */
  label: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const state = useRef<ScrollState>({ progress: 0, step: 0, stepProgress: 0, reduced: false });
  const [active, setActive] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    registerGsap();
    const n = steps.length;
    state.current.reduced = reduced;
    const ctx = gsap.context(() => {
      const els = gsap.utils.toArray<HTMLElement>("[data-step]");
      els.forEach((el, i) => {
        ScrollTrigger.create({
          trigger: el,
          start: i === 0 ? "top bottom" : "top 55%",
          end: i === n - 1 ? "bottom bottom" : "bottom 55%",
          onToggle: (self) => {
            if (!self.isActive) return;
            state.current.step = i;
            setActive(i);
          },
          onUpdate: (self) => {
            if (state.current.step !== i) return;
            const sp = reduced ? 1 : self.progress;
            state.current.stepProgress = sp;
            state.current.progress = (i + sp) / n;
          },
        });
      });
    }, root);
    return () => ctx.revert();
  }, [steps.length, reduced]);

  const sceneCol = sceneSide === "right" ? "lg:col-start-5" : "lg:col-start-1";
  const textCol = sceneSide === "right" ? "lg:col-start-1" : "lg:col-start-9";

  return (
    <section ref={root} aria-label={label} className="editorial-grid relative">
      <div className={`sticky top-0 z-0 col-span-12 col-start-1 row-start-1 h-[56svh] self-start lg:h-svh lg:col-span-8 ${sceneCol}`}>
        {scene(state, active)}
      </div>
      <ol className={`relative z-10 col-span-12 col-start-1 row-start-1 pt-[56svh] lg:col-span-4 lg:pt-0 ${textCol}`}>
        {steps.map((s, i) => (
          <li
            key={s.id}
            data-step={i}
            aria-current={active === i ? "step" : undefined}
            className="flex min-h-[80svh] items-end pb-8 lg:min-h-svh lg:items-center lg:pb-0"
          >
            <div
              className={`w-full bg-bg p-6 transition-opacity duration-700 ease-out-3 lg:bg-transparent lg:p-0 ${
                active === i ? "opacity-100" : "opacity-30"
              }`}
            >
              <span className="num mb-4 block text-micro text-faint">
                {String(i + 1).padStart(2, "0")} / {String(steps.length).padStart(2, "0")}
              </span>
              {s.content}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
