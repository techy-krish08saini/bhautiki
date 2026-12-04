"use client";

import { useState } from "react";
import OpticsScene from "./Scene";
import type { Element } from "./model";
import { bool, num, str, type ConceptProps } from "../types";

/** The pulses' clock is plain mutable state read by the scene each frame. */
function advance(c: { t: number }, dt: number) {
  c.t += dt;
}

/**
 * Concept scene for ray optics, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   element  "convex-lens" | "concave-lens" | "concave-mirror" | "convex-mirror"   default "convex-lens"
 *   rays     "principal" | "parallel"                                            default "principal"
 *   u        number, object distance in cm                                       default 30
 *   f        number, focal length (size) in cm                                   default 15
 *   h        number, object height in cm                                         default 3
 *   pulses   boolean, light pulses running along the rays                        default true
 */
export default function OpticsConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const p = { element: str(s, "element", "convex-lens") as Element, u: num(s, "u", 30), f: num(s, "f", 15), h: num(s, "h", 3) };
  const [clock] = useState(() => ({ t: 0 }));
  return (
    <OpticsScene
      fill
      p={p}
      mode={str(s, "rays", "principal") === "parallel" ? "parallel" : "principal"}
      layers={{ rays: true, extensions: true, pulses: bool(s, "pulses", true), marks: true }}
      clock={clock}
      drive={(dt) => {
        if (!scroll.current.reduced) advance(clock, dt);
      }}
    />
  );
}
