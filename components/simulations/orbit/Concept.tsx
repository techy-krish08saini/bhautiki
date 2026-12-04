"use client";

import { useRef, useState } from "react";
import OrbitScene from "./Scene";
import { RE, initialState, periodCircular, stepOrbit, vCircular, type OrbitParams } from "./model";
import { bool, num, type ConceptProps, type SceneState } from "../types";

/**
 * Concept scene for orbits (Newton's cannon), driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   speed     number, launch speed as a multiple of the circular speed v_c   default 1
 *             (0 falls straight, 1 circle, between 1 and √2 ellipse, √2 escapes)
 *   r0        number, start distance in Earth radii                          default 2
 *   alpha     number, aim in degrees from sideways                           default 0
 *   path, sectors, velocity, force   booleans
 *
 * Every orbit plays in about 8 s. With reduced motion the satellite is shown at its start.
 */
const paramsFor = (s: SceneState): OrbitParams => {
  const r0 = num(s, "r0", 2);
  return { r0, phi: 90, v0: (num(s, "speed", 1) * vCircular(r0 * RE)) / 1000, alpha: num(s, "alpha", 0) };
};

export default function OrbitConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const p = paramsFor(s);
  const [live] = useState(() => initialState(p));
  const step = useRef(-1);
  const hold = useRef(0);

  return (
    <OrbitScene
      fill
      p={p}
      live={live}
      layers={{
        velocity: bool(s, "velocity", true),
        force: bool(s, "force", false),
        path: bool(s, "path", true),
        sectors: bool(s, "sectors", false),
      }}
      drive={(dt) => {
        const st = scroll.current;
        const pp = paramsFor(steps[st.step]?.scene ?? {});
        if (step.current !== st.step || (hold.current > 1.5 && (live.crashed || live.escaped))) {
          step.current = st.step;
          hold.current = 0;
          Object.assign(live, initialState(pp));
        }
        if (st.reduced) return;
        if (live.crashed || live.escaped) hold.current += dt;
        else stepOrbit(live, dt * (periodCircular(pp.r0 * RE) / 8));
      }}
    />
  );
}
