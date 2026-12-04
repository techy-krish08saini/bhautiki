"use client";

import { useRef, useState } from "react";
import Scene from "./Scene";
import { analyse, startState, step, type BankParams } from "./model";
import { bool, num, type ConceptProps, type SceneState } from "../types";

/**
 * Concept scene for forces on a turning car, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   theta    number, bank angle in degrees              default 0
 *   mu       number, coefficient of friction            default 0.8
 *   radius   number, m                                  default 50
 *   speed    number, m/s; or the string "v0" for the speed that needs no friction   default 15
 *   weight, normal, friction, net, reaction   booleans (which forces to draw)
 */
const paramsFor = (s: SceneState): BankParams => {
  const theta = num(s, "theta", 0), r = num(s, "radius", 50), mu = num(s, "mu", 0.8);
  const v = s.speed === "v0" ? analyse({ v: 0, r, theta, mu }).v0 : num(s, "speed", 15);
  return { v, r, theta, mu };
};

/** The car state is plain mutable data read by the scene each frame. */
function restart(s: ReturnType<typeof startState>, p: BankParams) {
  Object.assign(s, startState(p));
}

export default function BankConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const p = paramsFor(s);
  const [live] = useState(() => startState(p));
  const c = useRef({ step: -1, hold: 0 });
  return (
    <Scene
      fill
      p={p}
      live={live}
      layers={{
        weight: bool(s, "weight", false),
        normal: bool(s, "normal", false),
        friction: bool(s, "friction", true),
        net: bool(s, "net", true),
        reaction: bool(s, "reaction", false),
      }}
      drive={(dt) => {
        const st = scroll.current;
        const pp = paramsFor(steps[st.step]?.scene ?? {});
        if (c.current.step !== st.step || c.current.hold > 1.2) {
          c.current.step = st.step;
          c.current.hold = 0;
          restart(live, pp);
        }
        if (st.reduced) return;
        if (live.off) c.current.hold += dt;
        else step(pp, live, dt);
      }}
    />
  );
}
