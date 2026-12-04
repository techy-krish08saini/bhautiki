"use client";

import dynamic from "next/dynamic";
import { useMemo, useRef, useState } from "react";
import { create } from "zustand";
import { createSimStore, type Params, type SimStore } from "@/lib/sim/store";
import { useSimLoop } from "@/lib/sim/useSimLoop";
import { LabFrame } from "@/components/ui/LabFrame";
import { Slider } from "@/components/ui/Slider";
import { LayerSwitch } from "@/components/ui/LayerSwitch";
import { Readout } from "@/components/ui/LiveNumber";
import { FormulaCard } from "@/components/ui/FormulaCard";
import { Button } from "@/components/ui/Button";
import { enclosedCharge, fieldAt, fluxThroughSphere, gaussPrediction, magnitude, preset, type PointCharge } from "./model";

const FieldScene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

/** Play, slow motion and reset drive the probe: a light test charge carried along the field. */
export const useFieldLab = createSimStore(
  { gaussR: 4, probeSpeed: 3 },
  { lines: true, lines3d: false, vectors: false, gauss: true, probe: true },
);

type ChargeState = {
  charges: PointCharge[];
  selected: string | null;
  gauss: { x: number; y: number; z: number };
  probeStart: { x: number; z: number };
  set: (p: Partial<Omit<ChargeState, "set">>) => void;
};

const useCharges = create<ChargeState>()((set) => ({
  charges: preset("unequal"),
  selected: "a",
  gauss: { x: -3, y: 0, z: 0 },
  probeStart: { x: -1.5, z: 3 },
  set: (p) => set(p),
}));

const LAYERS = [
  { key: "lines" as const, label: "Field lines", quantity: "field" as const },
  { key: "lines3d" as const, label: "Lines in 3D, not just the plane" },
  { key: "vectors" as const, label: "Field vectors on a grid", quantity: "velocity" as const },
  { key: "gauss" as const, label: "Gaussian surface" },
  { key: "probe" as const, label: "Test charge and its E", quantity: "force" as const },
];

let nextId = 0;

/** The probe is mutable state read by the scene every frame. */
type ProbePos = { x: number; z: number };
function moveProbe(p: ProbePos, dx: number, dz: number) {
  p.x += dx;
  p.z += dz;
}

export function FieldLab() {
  const store = useFieldLab;
  const p = store((s) => s.params);
  const layers = store((s) => s.layers);
  const { charges, selected, gauss, set } = useCharges();
  const [probe] = useState<ProbePos>(() => ({ ...useCharges.getState().probeStart }));
  const el = useRef<HTMLDivElement>(null);
  const E = useRef<[number, number, number]>([0, 0, 0]);

  useSimLoop(
    store,
    (_t, dt, pp) => {
      // The probe moves along Ê at a steady speed: it traces the field line through its start.
      const cs = useCharges.getState().charges;
      fieldAt(cs, [probe.x, 0, probe.z], E.current);
      const m = magnitude(E.current);
      const nearSink = cs.some((c) => c.q < 0 && Math.hypot(c.x - probe.x, c.z - probe.z) < 0.5);
      if (m < 1 || nearSink || Math.abs(probe.x) > 10 || Math.abs(probe.z) > 10) return;
      const step = Number(pp.probeSpeed) * dt; // cm
      moveProbe(probe, (E.current[0] / m) * step, (E.current[2] / m) * step);
    },
    { el, onReset: () => Object.assign(probe, useCharges.getState().probeStart) },
  );

  const sphere = { ...gauss, r: Number(p.gaussR) };
  const flux = useMemo(() => fluxThroughSphere(charges, sphere, 1500), [charges, sphere.x, sphere.z, sphere.r]); // eslint-disable-line react-hooks/exhaustive-deps
  const predicted = gaussPrediction(charges, sphere);
  const qin = enclosedCharge(charges, sphere);
  const sel = charges.find((c) => c.id === selected) ?? null;

  const addCharge = (q: number) => {
    const id = `c${nextId++}`;
    const spots: [number, number][] = [[0, -4], [0, 4], [-6, -5], [6, 5], [5, -5], [-5, 5]];
    const free = spots.find(([x, z]) => !charges.some((c) => Math.hypot(c.x - x, c.z - z) < 1.5)) ?? [0, 0];
    set({ charges: [...charges, { id, x: free[0], y: 0, z: free[1], q }], selected: id });
  };
  const fmt = (v: number) => {
    if (Math.abs(v) < 0.5) return "0";
    return Math.abs(v) >= 1000 ? v.toExponential(2).replace("e+", "\\times10^{") + "}" : v.toFixed(1);
  };

  return (
    <LabFrame
      ref={el}
      title="Charges and field"
      store={store as unknown as SimStore<Params, string>}
      scene={
        <FieldScene
          charges={charges}
          layers={layers}
          gauss={sphere}
          probe={probe}
          selected={selected}
          flux={`Φ = ${Math.abs(flux) < 0.5 ? "0" : flux.toFixed(0)} N m²/C`}
          onSelect={(id) => set({ selected: id })}
          onMoveCharge={(id, x, z) => set({ charges: useCharges.getState().charges.map((c) => (c.id === id ? { ...c, x, z } : c)) })}
          onMoveGauss={(x, z) => set({ gauss: { x, y: 0, z } })}
          onMoveProbe={(x, z) => {
            Object.assign(probe, { x, z });
            set({ probeStart: { x, z } });
          }}
        />
      }
      controls={
        <>
          <p className="text-small text-muted">
            Drag charges to move them. Drag the square on the sphere to move the surface. Drag the ring (test charge), then
            press Play to let the field carry it.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => addCharge(2)} disabled={charges.length >= 6}>
              Add +2 nC
            </Button>
            <Button size="sm" onClick={() => addCharge(-2)} disabled={charges.length >= 6}>
              Add −2 nC
            </Button>
            <Button size="sm" variant="ghost" onClick={() => set({ charges: preset("unequal"), selected: "a" })}>
              Start again
            </Button>
          </div>
          <div className="grid gap-6">
            {sel ? (
              <div className="grid gap-2">
                <Slider
                  label="Selected charge"
                  symbol="q"
                  value={sel.q}
                  min={-5}
                  max={5}
                  step={0.5}
                  digits={1}
                  unit="nC"
                  unitSpoken="nanocoulombs"
                  onChange={(q) => set({ charges: charges.map((c) => (c.id === sel.id ? { ...c, q: q === 0 ? 0.5 : q } : c)) })}
                />
                <Slider label="Selected charge, across" symbol="x" value={sel.x} min={-9} max={9} step={0.25} digits={2} unit="cm" unitSpoken="centimetres" onChange={(x) => set({ charges: charges.map((c) => (c.id === sel.id ? { ...c, x } : c)) })} />
                <Button size="sm" variant="ghost" className="justify-self-start" disabled={charges.length <= 1} onClick={() => set({ charges: charges.filter((c) => c.id !== sel.id), selected: null })}>
                  Remove this charge
                </Button>
              </div>
            ) : (
              <p className="text-small text-faint">Click a charge to select it.</p>
            )}
            <Slider label="Surface radius" symbol="r" value={Number(p.gaussR)} min={1} max={9} step={0.25} digits={2} unit="cm" unitSpoken="centimetres" onChange={(v) => store.getState().setParam("gaussR", v)} />
          </div>
          <LayerSwitch items={LAYERS} value={layers} onChange={(k, on) => store.getState().setLayer(k, on)} />
        </>
      }
      readouts={
        <>
          <Readout
            symbol="|E|"
            label="At test charge"
            get={() => magnitude(fieldAt(useCharges.getState().charges, [probe.x, 0, probe.z]))}
            unit="N/C"
            digits={0}
            accent="accent"
          />
          <Readout symbol="q_{\text{in}}" label="Inside surface" get={() => enclosedCharge(useCharges.getState().charges, { ...useCharges.getState().gauss, r: Number(store.getState().params.gaussR) })} unit="nC" digits={1} />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 md:col-span-6">
            <FormulaCard
              name="Gauss's law, checked by the computer"
              tex="\oint \vec E \cdot d\vec A = \dfrac{q_{\text{in}}}{\varepsilon_0}"
              live={`\\underbrace{${fmt(flux)}}_{\\textstyle\\sum \\vec E\\cdot\\Delta\\vec A} \\;\\approx\\; \\dfrac{${qin.toFixed(1)}\\times10^{-9}}{8.854\\times10^{-12}} = ${fmt(predicted)}\\ \\text{N m}^2/\\text{C}`}
              note="The left side is added up from the field at 1500 points on the sphere. Move the surface, resize it, or move charges outside it: the flux only changes when charge crosses the surface."
            />
          </div>
          <div className="col-span-12 md:col-span-6">
            <FormulaCard
              name="Field of a point charge, and superposition"
              tex="\vec E = \dfrac{1}{4\pi\varepsilon_0}\sum_i \dfrac{q_i}{r_i^2}\,\hat r_i"
              live={sel ? `\\text{selected: } q = ${sel.q.toFixed(1)}\\ \\text{nC};\\quad E \\text{ at } 2\\ \\text{cm} = \\dfrac{9\\times10^{9} \\times ${Math.abs(sel.q).toFixed(1)}\\times10^{-9}}{(0.02)^2} = ${((8.9875e9 * Math.abs(sel.q) * 1e-9) / 0.0004).toExponential(2).replace("e+", "\\times10^{")}}\\ \\text{N/C}` : undefined}
              note="Each charge makes its own field; the total is their vector sum. Field lines show the direction of the total."
            />
          </div>
        </div>
      }
    />
  );
}
