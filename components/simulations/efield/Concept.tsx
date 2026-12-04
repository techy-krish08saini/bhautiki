"use client";

import { useMemo } from "react";
import FieldScene from "./Scene";
import { fluxThroughSphere, preset } from "./model";
import { bool, num, str, type ConceptProps } from "../types";

/**
 * Concept scene for electric fields, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   preset   "single+" | "single-" | "dipole" | "like" | "unequal"   default "single+"
 *   lines3d  boolean, lines in all directions                       default false
 *   vectors  boolean, field vectors on a grid                       default false
 *   gauss    boolean, show a Gaussian sphere with its flux          default false
 *   gaussX   number, sphere centre in cm                            default 0
 *   gaussR   number, sphere radius in cm                            default 3
 */
export default function FieldConcept({ steps, active }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const name = str(s, "preset", "single+");
  const charges = useMemo(() => preset(name), [name]);
  const showGauss = bool(s, "gauss", false);
  const sphere = { x: num(s, "gaussX", 0), y: 0, z: 0, r: num(s, "gaussR", 3) };
  const flux = useMemo(() => (showGauss ? fluxThroughSphere(charges, sphere) : 0), [charges, showGauss, sphere.x, sphere.r]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <FieldScene
      fill
      charges={charges}
      layers={{ lines: true, lines3d: bool(s, "lines3d", false), vectors: bool(s, "vectors", false), gauss: showGauss, probe: false }}
      gauss={sphere}
      flux={`Φ = ${Math.abs(flux) < 0.5 ? "0" : flux.toFixed(0)} N m²/C`}
    />
  );
}
