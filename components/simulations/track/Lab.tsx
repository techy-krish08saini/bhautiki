"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { createSimStore, type Params, type SimStore } from "@/lib/sim/store";
import { useSimLoop } from "@/lib/sim/useSimLoop";
import { Series } from "@/lib/sim/series";
import { LabFrame } from "@/components/ui/LabFrame";
import { Slider } from "@/components/ui/Slider";
import { Readout } from "@/components/ui/LiveNumber";
import { FormulaCard } from "@/components/ui/FormulaCard";
import { LiveGraph } from "@/components/ui/LiveGraph";
import { EnergyBars } from "@/components/ui/EnergyBars";
import { G, createTrackState, energies, stepTrack, type TrackParams } from "./model";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[2/1] w-full border border-plate-rule bg-plate/55" />,
});

export const useTrackLab = createSimStore({ h0: 20, h1: 12, mu: 0, m: 2 } as TrackParams, {});

function restart(s: ReturnType<typeof createTrackState>) {
  Object.assign(s, createTrackState());
}

export function TrackLab() {
  const store = useTrackLab;
  const p = store((s) => s.params);
  const [live] = useState(createTrackState);
  const [ks] = useState(() => new Series(900));
  const [us] = useState(() => new Series(900));
  const [hs] = useState(() => new Series(900));
  const el = useRef<HTMLDivElement>(null);

  useSimLoop(
    store,
    (_t, dt, pp) => {
      // m s̈ = −mg sinθ − μmg cosθ sign(ṡ) along the track (model.ts)
      stepTrack(pp, live, dt);
      const e = energies(pp, live);
      ks.push(live.t, e.K);
      us.push(live.t, e.U);
      hs.push(live.t, e.heat);
      if (live.t > 30) store.getState().reset();
    },
    {
      el,
      onReset: () => {
        restart(live);
        ks.clear();
        us.clear();
        hs.clear();
      },
    },
  );

  const set = (k: keyof TrackParams) => (v: number) => {
    store.getState().setParam(k, v);
    store.getState().reset();
  };
  const vBottom = Math.sqrt(2 * G * p.h0);
  const E0 = p.m * G * p.h0;

  return (
    <LabFrame
      ref={el}
      title="Energy on a track"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene p={p} live={live} className="aspect-[2/1] w-full" />}
      controls={
        <>
          <div className="grid gap-6">
            <Slider label="Start height" symbol="h_0" value={p.h0} min={5} max={30} step={0.5} digits={1} unit="m" unitSpoken="metres" onChange={set("h0")} />
            <Slider label="Hill height" symbol="h_1" value={p.h1} min={0} max={35} step={0.5} digits={1} unit="m" unitSpoken="metres" onChange={set("h1")} />
            <Slider label="Friction" symbol="\mu" value={p.mu} min={0} max={0.15} step={0.005} digits={3} onChange={set("mu")} hint="0 is a perfectly smooth track." />
            <Slider label="Mass" symbol="m" value={p.m} min={0.5} max={5} step={0.5} digits={1} unit="kg" unitSpoken="kilograms" onChange={set("m")} />
          </div>
          <EnergyBars
            bars={[
              { key: "K", label: "Kinetic", symbol: "K", tone: "second" },
              { key: "U", label: "Potential", symbol: "U", tone: "accent" },
              { key: "heat", label: "Heat", symbol: "Q", tone: "fg" },
            ]}
            get={() => energies(store.getState().params, live)}
            max={() => store.getState().params.m * G * store.getState().params.h0}
          />
        </>
      }
      readouts={
        <>
          <Readout symbol="v" label="Speed" get={() => Math.abs(live.v)} unit="m/s" digits={2} accent="second" />
          <Readout symbol="y" label="Height" get={() => energies(store.getState().params, live).y} unit="m" digits={2} />
          <Readout symbol="K+U+Q" label="Total" get={() => energies(store.getState().params, live).total} unit="J" digits={1} />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 md:col-span-5">
            <FormulaCard
              name="Speed from height (no friction)"
              tex="\tfrac12 mv^2 = mg\,(h_0 - y) \;\Rightarrow\; v = \sqrt{2g(h_0 - y)}"
              live={`v_{\\text{bottom}} = \\sqrt{2 \\times 9.8 \\times ${p.h0}} = ${vBottom.toFixed(1)}\\,\\text{m/s};\\quad E = mgh_0 = ${E0.toFixed(0)}\\,\\text{J}`}
              note="The mass cancels: change it and the ball moves the same way, only the energies scale."
            />
          </div>
          <div className="col-span-12 md:col-span-7">
            <LiveGraph
              ariaLabel="Kinetic, potential and heat energy against time. Without friction, kinetic and potential trade places and their sum stays flat."
              lines={[
                { series: ks, quantity: "velocity", label: "K" },
                { series: us, quantity: "force", label: "U" },
                { series: hs, quantity: "position", label: "heat" },
              ]}
              x={{ label: "Time", unit: "s" }}
              y={{ label: "Energy", unit: "J", domain: [0, Math.ceil(E0 / 50) * 50] }}
              window={12}
              height={220}
              redrawKey={JSON.stringify(p)}
            />
          </div>
        </div>
      }
    />
  );
}
