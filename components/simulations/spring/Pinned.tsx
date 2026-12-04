"use client";

import dynamic from "next/dynamic";
import { PinnedScene } from "@/components/scenes/PinnedScene";
import { RichText } from "@/components/ui/Tex";

const SpringConcept = dynamic(() => import("./Concept"), {
  ssr: false,
  loading: () => <div className="h-full w-full border border-plate-rule bg-plate/55" />,
});

const STEPS = [
  { id: "rest", scene: { mode: "rest" }, title: "At rest, nothing pulls.", body: "The spring is at its natural length. The block sits at $x = 0$. No stretch, so no force." },
  { id: "pull", scene: { mode: "pull" }, title: "Stretch it, and it pulls back.", body: "Scroll to pull the block to the right. The force grows with the stretch and points the other way: $F = -kx$." },
  { id: "release", scene: { mode: "release" }, title: "Let go, and it overshoots.", body: "The block is fastest at $x = 0$, where the force is zero. It carries on past, and the spring slows it down. That is oscillation." },
];

/** Kit demo of a pinned concept sequence (the same scene chapters use). */
export function SpringPinned() {
  return (
    <PinnedScene
      label="How a spring makes a block oscillate, in three steps"
      scene={(scroll, active) => <SpringConcept steps={STEPS} active={active} scroll={scroll} />}
      steps={STEPS.map((s) => ({
        id: s.id,
        content: (
          <div className="grid gap-4">
            <h3 className="text-h3">{s.title}</h3>
            <p className="max-w-[44ch] text-lead text-muted">
              <RichText>{s.body}</RichText>
            </p>
          </div>
        ),
      }))}
    />
  );
}
