"use client";

import { useRef } from "react";
import Scene from "./Scene";
import { createGas, setTemperature, stepGas, type Gas } from "./model";
import { bool, num, str, type ConceptProps, type SceneState } from "../types";

/**
 * Concept scene for kinetic theory, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode    "all" | "single" (just one molecule, to show where pressure comes from)   default "all"
 *   N       number of molecules        default 250
 *   T       temperature in K           default 300   (simulation: T = 1 is 150 K)
 *   trace   boolean, trail behind the highlighted molecule   default true
 */
const fresh = (s: SceneState): Gas => createGas({ N: str(s, "mode", "all") === "single" ? 1 : num(s, "N", 250), T: num(s, "T", 300) / 150, side: 4 }, 3);

export default function GasConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const gas = useRef<Gas>(fresh(s));
  const c = useRef({ step: -1 });
  return (
    <Scene
      fill
      gas={gas}
      single={str(s, "mode", "all") === "single"}
      trace={bool(s, "trace", true)}
      drive={(dt) => {
        const st = scroll.current;
        const sc = steps[st.step]?.scene ?? {};
        if (c.current.step !== st.step) {
          c.current.step = st.step;
          gas.current = fresh(sc);
        }
        const T = num(sc, "T", 300) / 150;
        if (Math.abs(gas.current.T - T) > 1e-9) setTemperature(gas.current, T);
        if (!st.reduced) stepGas(gas.current, dt * 0.8);
      }}
    />
  );
}
