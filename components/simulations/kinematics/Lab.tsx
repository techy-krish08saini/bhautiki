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
import { brakingDistance, carAt, createCarState, reactionDistance, stopTime, stoppingDistance, type CarParams } from "./model";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

export const useKinematicsLab = createSimStore(
  { u: 20, tr: 1, b: 5 } as CarParams,
  { velocity: true, acceleration: true, distances: true, graphs: true },
);

const LAYERS = [
  { key: "velocity" as const, label: "Velocity", quantity: "velocity" as const },
  { key: "acceleration" as const, label: "Acceleration", quantity: "acceleration" as const },
  { key: "distances" as const, label: "Reaction and braking distances" },
  { key: "graphs" as const, label: "x–t and v–t graphs" },
];

export function KinematicsLab() {
  const store = useKinematicsLab;
  const p = store((s) => s.params);
  const layers = store((s) => s.layers);
  const [live] = useState(createCarState);
  const [fall] = useState(() => ({ y: 0, v: 0 }));
  const [xs] = useState(() => new Series(500));
  const [vs] = useState(() => new Series(500));
  const el = useRef<HTMLDivElement>(null);

  useSimLoop(
    store,
    (t, _dt, pp) => {
      // Exact piecewise solution of constant acceleration (model.ts)
      carAt(pp, t, live);
      if (t <= stopTime(pp) + 0.05) {
        xs.push(t, live.x);
        vs.push(t, live.v);
      }
      if (t > stopTime(pp) + 1.5) store.getState().reset(); // drive again
    },
    {
      el,
      onReset: () => {
        xs.clear();
        vs.clear();
      },
    },
  );

  const set = (k: keyof CarParams) => (v: number) => {
    store.getState().setParam(k, v);
    store.getState().reset();
  };
  const d = stoppingDistance(p);
  const tEnd = Math.ceil(stopTime(p) + 0.5);

  return (
    <LabFrame
      ref={el}
      title="Braking distance"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene p={p} live={live} fall={fall} mode="car" layers={layers} className="aspect-[2/1] w-full" />}
      controls={
        <>
          <div className="grid gap-6">
            <Slider label="Speed" symbol="u" value={p.u} min={5} max={35} step={0.5} digits={1} unit="m/s" unitSpoken="metres per second" onChange={set("u")} hint={`${(p.u * 3.6).toFixed(0)} km/h`} />
            <Slider label="Reaction time" symbol="t_r" value={p.tr} min={0.2} max={2} step={0.05} digits={2} unit="s" unitSpoken="seconds" onChange={set("tr")} />
            <Slider label="Braking deceleration" symbol="b" value={p.b} min={3} max={9} step={0.1} digits={1} unit="m/s²" unitSpoken="metres per second squared" onChange={set("b")} hint="About 7 m/s² on dry road, 4 on wet." />
          </div>
          <LayerSwitch items={LAYERS} value={layers} onChange={(k, on) => store.getState().setLayer(k, on)} />
        </>
      }
      readouts={
        <>
          <Readout symbol="t" label="Time" get={() => live.t} unit="s" digits={2} />
          <Readout symbol="x" label="Position" get={() => live.x} unit="m" digits={1} />
          <Readout symbol="v" label="Velocity" get={() => live.v} unit="m/s" digits={2} accent="second" />
          <Readout symbol="a" label="Acceleration" get={() => live.a} unit="m/s²" digits={1} accent="accent" />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 md:col-span-5">
            <FormulaCard
              name="Stopping distance"
              tex="d = u\,t_r + \dfrac{u^2}{2b}"
              live={`d = ${p.u.toFixed(1)} \\times ${p.tr.toFixed(2)} + \\dfrac{(${p.u.toFixed(1)})^2}{2 \\times ${p.b.toFixed(1)}} = ${reactionDistance(p).toFixed(1)} + ${brakingDistance(p).toFixed(1)} = ${d.toFixed(1)}\\,\\text{m}`}
              note="The first part grows with speed; the second with the square of speed. Double $u$ and see which part wins."
            />
          </div>
          {layers.graphs && (
            <div className="col-span-12 grid gap-8 md:col-span-7 md:grid-cols-2">
              <LiveGraph ariaLabel="Position against time: a straight line while reacting, then a curve that flattens as the car stops." lines={[{ series: xs, quantity: "position", label: "x" }]} x={{ label: "Time", unit: "s", domain: [0, tEnd] }} y={{ label: "Position", unit: "m", domain: [0, Math.ceil(d / 10) * 10 + 10] }} height={200} redrawKey={`${p.u}-${p.tr}-${p.b}`} />
              <LiveGraph ariaLabel="Velocity against time: flat while reacting, then a straight line down to zero. The area under it is the stopping distance." lines={[{ series: vs, quantity: "velocity", label: "v" }]} x={{ label: "Time", unit: "s", domain: [0, tEnd] }} y={{ label: "Velocity", unit: "m/s", domain: [0, 36] }} height={200} redrawKey={`${p.u}-${p.tr}-${p.b}`} />
            </div>
          )}
        </div>
      }
    />
  );
}
