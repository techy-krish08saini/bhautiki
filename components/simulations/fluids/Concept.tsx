"use client";

import { useState } from "react";
import Scene, { type FluidMode } from "./Scene";
import { bool, num, str, type ConceptProps } from "../types";

function tick(c: { t: number }, dt: number) {
  c.t += dt;
}

/**
 * Concept scene for fluids, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode     "tank" | "pipe"                                default "tank"
 *   tank:    H, S, h1, h2 (m); jets, arrows (booleans)
 *   pipe:    v1 (m/s, 1), ratio (A₁/A₂, 2)
 */
export default function FluidsConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [clock] = useState(() => ({ t: 0 }));
  return (
    <Scene
      fill
      mode={str(s, "mode", "tank") as FluidMode}
      tank={{ H: num(s, "H", 3), S: num(s, "S", 0.5), h1: num(s, "h1", 0.8), h2: num(s, "h2", 2.2) }}
      pipeP={{ v1: num(s, "v1", 1), ratio: num(s, "ratio", 2), P1: 20000 }}
      jets={bool(s, "jets", true)}
      arrows={bool(s, "arrows", false)}
      clock={clock}
      drive={(dt) => {
        if (!scroll.current.reduced) tick(clock, dt);
      }}
    />
  );
}
