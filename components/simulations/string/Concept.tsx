"use client";

import { useState } from "react";
import Scene, { type WaveMode } from "./Scene";
import { bool, num, str, type ConceptProps } from "../types";

/** The phase clock is plain mutable data read by the scene each frame. */
function advance(c: { theta: number }, dt: number) {
  c.theta += dt;
}

/**
 * Concept scene for waves, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode      "travel" | "longitudinal" | "superpose" | "standing" | "beats"   default "travel"
 *   harmonic  number, for "standing"                                          default 3
 *   speed     number, how fast the pattern moves (1 = normal)                 default 1
 *   parts     boolean, show the two waves that add up in "superpose"         default true
 */
export default function StringConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [clock] = useState(() => ({ theta: 0 }));
  return (
    <Scene
      fill
      p={{ f: 0, T: 80, L: 0.6, mu: 5 }}
      mode={str(s, "mode", "travel") as WaveMode}
      harmonicN={num(s, "harmonic", 3)}
      showParts={bool(s, "parts", true)}
      clock={clock}
      drive={(dt) => {
        const st = scroll.current;
        if (st.reduced) return;
        const sc = steps[st.step]?.scene ?? {};
        advance(clock, dt * 2 * Math.PI * 0.6 * num(sc, "speed", 1));
      }}
    />
  );
}
