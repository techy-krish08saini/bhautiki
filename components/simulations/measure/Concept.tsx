"use client";

import { useState } from "react";
import Scene from "./Scene";
import { TARGETS, echoTime, type TargetId } from "./model";
import { num, str, type ConceptProps } from "../types";

/** The pulse clock is plain mutable data read by the scene each frame. */
function tick(p: { t: number }, dt: number, cycle: number) {
  p.t = (p.t + dt) % cycle;
}

/**
 * Concept scene for measurement: timing a laser echo, drawn to scale.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   target    "moon" | "satellite"                     default "moon"
 *   decimals  number, decimal places the clock shows    default 2
 */
export default function MeasureConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const target = str(s, "target", "moon") as TargetId;
  const [pulse] = useState(() => ({ t: 0 }));
  return (
    <Scene
      fill
      target={target}
      decimals={num(s, "decimals", 2)}
      pulse={pulse}
      drive={(dt) => {
        if (scroll.current.reduced) return;
        tick(pulse, dt, echoTime(TARGETS[target].d) + 1.5);
      }}
    />
  );
}
