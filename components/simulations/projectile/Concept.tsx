"use client";

import { useRef, useState } from "react";
import ProjectileScene from "./Scene";
import { createProjectileState, projectileAt, timeOfFlight, timeToTop } from "./model";
import { bool, num, str, type ConceptProps } from "../types";

/**
 * Concept scene for projectile motion, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   speed        number, m/s                    default 20
 *   angle        number, degrees                default 40
 *   height       number, m                      default 0
 *   mode         "aim" | "fly" | "top"          default "fly"
 *                aim: ball at launch; fly: launch on repeat; top: held at the highest point
 *   velocity, components, acceleration, path, compare   booleans
 *
 * With reduced motion, "fly" is shown held at the highest point.
 */
export default function ProjectileConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const p = { u: num(s, "speed", 20), theta: num(s, "angle", 40), h: num(s, "height", 0) };
  const [live] = useState(() => createProjectileState(p));
  const clock = useRef({ t: 0, step: -1 });

  return (
    <ProjectileScene
      fill
      p={p}
      live={live}
      layers={{
        velocity: bool(s, "velocity", true),
        components: bool(s, "components", false),
        acceleration: bool(s, "acceleration", false),
        path: bool(s, "path", false),
        compare: bool(s, "compare", false),
      }}
      drive={(dt) => {
        const st = scroll.current;
        const c = clock.current;
        const sc = steps[st.step]?.scene ?? {};
        const pp = { u: num(sc, "speed", 20), theta: num(sc, "angle", 40), h: num(sc, "height", 0) };
        const mode = str(sc, "mode", "fly");
        if (c.step !== st.step) {
          c.step = st.step;
          c.t = 0;
        }
        if (mode === "aim") projectileAt(pp, 0, live);
        else if (mode === "top" || st.reduced) projectileAt(pp, timeToTop(pp), live);
        else {
          c.t += dt;
          if (c.t > timeOfFlight(pp) + 1) c.t = 0; // relaunch after landing
          projectileAt(pp, c.t, live);
        }
      }}
    />
  );
}
