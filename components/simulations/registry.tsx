"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { ConceptProps } from "./types";
import type { SimId } from "./ids";

/**
 * Every simulation a chapter can use, by the id in its JSON ("sim": "spring").
 * Each is code-split: a chapter only downloads its own simulation.
 *
 * To add one: create components/simulations/<id>/ with model.ts (pure
 * physics + tests), Scene.tsx, Lab.tsx and Concept.tsx, then add the id to
 * ids.ts and register it here.
 */
const plate = () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />;
const fill = () => <div className="h-full w-full border border-plate-rule bg-plate/55" />;

type Sim = { Lab: ComponentType; Concept: ComponentType<ConceptProps> };

export const SIMS: Record<SimId, Sim> = {
  spring: {
    Lab: dynamic(() => import("./spring/Lab").then((m) => m.SpringLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./spring/Concept"), { ssr: false, loading: fill }),
  },
  projectile: {
    Lab: dynamic(() => import("./projectile/Lab").then((m) => m.ProjectileLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./projectile/Concept"), { ssr: false, loading: fill }),
  },
  orbit: {
    Lab: dynamic(() => import("./orbit/Lab").then((m) => m.OrbitLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./orbit/Concept"), { ssr: false, loading: fill }),
  },
  efield: {
    Lab: dynamic(() => import("./efield/Lab").then((m) => m.FieldLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./efield/Concept"), { ssr: false, loading: fill }),
  },
  optics: {
    Lab: dynamic(() => import("./optics/Lab").then((m) => m.OpticsLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./optics/Concept"), { ssr: false, loading: fill }),
  },
  kinematics: {
    Lab: dynamic(() => import("./kinematics/Lab").then((m) => m.KinematicsLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./kinematics/Concept"), { ssr: false, loading: fill }),
  },
  banking: {
    Lab: dynamic(() => import("./banking/Lab").then((m) => m.BankLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./banking/Concept"), { ssr: false, loading: fill }),
  },
  string: {
    Lab: dynamic(() => import("./string/Lab").then((m) => m.StringLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./string/Concept"), { ssr: false, loading: fill }),
  },
  induction: {
    Lab: dynamic(() => import("./induction/Lab").then((m) => m.InductionLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./induction/Concept"), { ssr: false, loading: fill }),
  },
  measure: {
    Lab: dynamic(() => import("./measure/Lab").then((m) => m.MeasureLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./measure/Concept"), { ssr: false, loading: fill }),
  },
  track: {
    Lab: dynamic(() => import("./track/Lab").then((m) => m.TrackLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./track/Concept"), { ssr: false, loading: fill }),
  },
  rotation: {
    Lab: dynamic(() => import("./rotation/Lab").then((m) => m.RotationLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./rotation/Concept"), { ssr: false, loading: fill }),
  },
  wire: {
    Lab: dynamic(() => import("./wire/Lab").then((m) => m.WireLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./wire/Concept"), { ssr: false, loading: fill }),
  },
  fluids: {
    Lab: dynamic(() => import("./fluids/Lab").then((m) => m.FluidsLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./fluids/Concept"), { ssr: false, loading: fill }),
  },
  heating: {
    Lab: dynamic(() => import("./heating/Lab").then((m) => m.HeatingLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./heating/Concept"), { ssr: false, loading: fill }),
  },
  piston: {
    Lab: dynamic(() => import("./piston/Lab").then((m) => m.PistonLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./piston/Concept"), { ssr: false, loading: fill }),
  },
  gas: {
    Lab: dynamic(() => import("./gas/Lab").then((m) => m.GasLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./gas/Concept"), { ssr: false, loading: fill }),
  },
  capacitor: {
    Lab: dynamic(() => import("./capacitor/Lab").then((m) => m.CapacitorLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./capacitor/Concept"), { ssr: false, loading: fill }),
  },
  circuit: {
    Lab: dynamic(() => import("./circuit/Lab").then((m) => m.CircuitLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./circuit/Concept"), { ssr: false, loading: fill }),
  },
  lorentz: {
    Lab: dynamic(() => import("./lorentz/Lab").then((m) => m.LorentzLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./lorentz/Concept"), { ssr: false, loading: fill }),
  },
  magnet: {
    Lab: dynamic(() => import("./magnet/Lab").then((m) => m.MagnetLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./magnet/Concept"), { ssr: false, loading: fill }),
  },
  lcr: {
    Lab: dynamic(() => import("./lcr/Lab").then((m) => m.LcrLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./lcr/Concept"), { ssr: false, loading: fill }),
  },
  emwave: {
    Lab: dynamic(() => import("./emwave/Lab").then((m) => m.EmLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./emwave/Concept"), { ssr: false, loading: fill }),
  },
  young: {
    Lab: dynamic(() => import("./young/Lab").then((m) => m.YoungLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./young/Concept"), { ssr: false, loading: fill }),
  },
  photo: {
    Lab: dynamic(() => import("./photo/Lab").then((m) => m.PhotoLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./photo/Concept"), { ssr: false, loading: fill }),
  },
  bohr: {
    Lab: dynamic(() => import("./bohr/Lab").then((m) => m.BohrLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./bohr/Concept"), { ssr: false, loading: fill }),
  },
  nucleus: {
    Lab: dynamic(() => import("./nucleus/Lab").then((m) => m.NucleusLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./nucleus/Concept"), { ssr: false, loading: fill }),
  },
  diode: {
    Lab: dynamic(() => import("./diode/Lab").then((m) => m.DiodeLab), { ssr: false, loading: plate }),
    Concept: dynamic(() => import("./diode/Concept"), { ssr: false, loading: fill }),
  },
};

export function SimLab({ id }: { id: string }) {
  const Lab = SIMS[id as SimId]?.Lab;
  return Lab ? <Lab /> : <MissingSim id={id} />;
}

export function SimConcept({ id, ...props }: ConceptProps & { id: string }) {
  const Concept = SIMS[id as SimId]?.Concept;
  return Concept ? <Concept {...props} /> : <MissingSim id={id} />;
}

function MissingSim({ id }: { id: string }) {
  return (
    <div className="grid aspect-[4/3] h-full w-full place-items-center border border-plate-rule bg-plate/55">
      <p className="label-caps text-plate-muted">Simulation “{id}” is not built yet</p>
    </div>
  );
}
