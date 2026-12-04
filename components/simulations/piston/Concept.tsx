"use client";

import { useRef, useState } from "react";
import Scene from "./Scene";
import type { Process } from "./model";
import { num, str, type ConceptProps } from "../types";

function setS(live: { s: number }, s: number) {
  live.s = s;
}

/**
 * Concept scene for thermodynamics, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   process  "isothermal" | "adiabatic" | "isobaric" | "isochoric" | "cycle"   default "isobaric"
 *   ratio    V₂/V₁ (T₂/T₁ for isochoric)                                         default 2
 * Scrolling through the step moves the gas along the process.
 */
export default function PistonConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [live] = useState(() => ({ s: 0 }));
  const c = useRef({ step: -1 });
  return (
    <Scene
      fill
      holdHeat
      p={{ process: str(s, "process", "isobaric") as Process, ratio: num(s, "ratio", 2) }}
      live={live}
      drive={() => {
        const st = scroll.current;
        if (c.current.step !== st.step) c.current.step = st.step;
        setS(live, st.reduced ? 1 : Math.min(1, st.stepProgress * 1.15));
      }}
    />
  );
}
