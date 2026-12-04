"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { createSimStore, type Params, type SimStore } from "@/lib/sim/store";
import { useSimLoop } from "@/lib/sim/useSimLoop";
import { Series } from "@/lib/sim/series";
import { LabFrame } from "@/components/ui/LabFrame";
import { Slider } from "@/components/ui/Slider";
import { LayerSwitch } from "@/components/ui/LayerSwitch";
import { Readout } from "@/components/ui/LiveNumber";
import { FormulaCard } from "@/components/ui/FormulaCard";
import { LiveGraph } from "@/components/ui/LiveGraph";
import { EnergyBars } from "@/components/ui/EnergyBars";
import { createSpringState, period, springAt, totalEnergy, type SpringParams } from "./model";

const SpringScene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

export const useSpringLab = createSimStore(
  { m: 1, k: 20, A: 0.3 } as SpringParams,
  { velocity: true, force: true, energy: true, graph: true },
);

const LAYERS = [
  { key: "velocity" as const, label: "Velocity", quantity: "velocity" as const },
  { key: "force" as const, label: "Spring force", quantity: "force" as const },
  { key: "energy" as const, label: "Energy bars" },
  { key: "graph" as const, label: "x–t graph" },
];

export function SpringLab() {
  const store = useSpringLab;
  const params = store((s) => s.params);
  const layers = store((s) => s.layers);
  const [live] = useState(createSpringState);
  const [xs] = useState(() => new Series(720));
  const el = useRef<HTMLDivElement>(null);

  useSimLoop(
    store,
    (t, _dt, p) => {
      // Physics: x = A cos(ωt), v = −Aω sin(ωt), F = −kx  (see model.ts)
      springAt(p, t, live);
      xs.push(t, live.x);
    },
    { el, onReset: () => xs.clear() },
  );

  // Changing a variable re-releases the block from x = A.
  const set = (key: keyof SpringParams) => (v: number) => {
    store.getState().setParam(key, v);
    store.getState().reset();
  };

  const T = period(params);
  const E = totalEnergy(params);

  return (
    <LabFrame
      ref={el}
      title="Spring and block"
      store={store as unknown as SimStore<Params, string>}
      scene={<SpringScene live={live} layers={layers} />}
      controls={
        <>
          <div className="grid gap-6">
            <Slider label="Mass" symbol="m" value={params.m} min={0.2} max={4} step={0.1} digits={1} unit="kg" unitSpoken="kilograms" onChange={set("m")} />
            <Slider label="Spring constant" symbol="k" value={params.k} min={5} max={80} step={1} digits={0} unit="N/m" unitSpoken="newtons per metre" onChange={set("k")} />
            <Slider label="Amplitude" symbol="A" value={params.A} min={0.05} max={0.5} step={0.01} digits={2} unit="m" unitSpoken="metres" onChange={set("A")} />
          </div>
          <LayerSwitch items={LAYERS} value={layers} onChange={(k, on) => store.getState().setLayer(k, on)} />
        </>
      }
      readouts={
        <>
          <Readout symbol="x" label="Displacement" get={() => live.x} unit="m" digits={3} />
          <Readout symbol="v" label="Velocity" get={() => live.v} unit="m/s" digits={3} accent="second" />
          <Readout symbol="F" label="Force" get={() => live.F} unit="N" digits={2} accent="accent" />
          <Readout symbol="t" label="Time" get={() => store.getState().clock.t} unit="s" digits={2} />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 md:col-span-6">
            <FormulaCard
              name="Period of a spring–mass system"
              tex="T = 2\pi\sqrt{\dfrac{m}{k}}"
              live={`T = 2\\pi\\sqrt{\\dfrac{${params.m.toFixed(1)}\\,\\text{kg}}{${params.k.toFixed(0)}\\,\\text{N/m}}} = ${T.toFixed(3)}\\,\\text{s}`}
              note="Amplitude does not appear. Move $A$ and watch $T$ stay the same."
            />
          </div>
          <div className="col-span-12 grid content-start gap-8 md:col-span-6">
            {layers.graph && (
              <LiveGraph
                ariaLabel="Displacement against time. A cosine curve."
                lines={[{ series: xs, quantity: "position", label: "x(t)" }]}
                x={{ label: "Time", unit: "s" }}
                y={{ label: "Displacement", unit: "m", domain: [-0.55, 0.55] }}
                window={6}
                height={180}
              />
            )}
            {layers.energy && (
              <EnergyBars
                bars={[
                  { key: "ke", label: "Kinetic", symbol: "K", tone: "second" },
                  { key: "pe", label: "Potential", symbol: "U", tone: "accent" },
                  { key: "E", label: "Total", symbol: "E", tone: "fg" },
                ]}
                get={() => ({ ke: live.ke, pe: live.pe, E: live.E })}
                max={() => E}
              />
            )}
          </div>
        </div>
      }
    />
  );
}
