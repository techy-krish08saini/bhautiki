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
import { stages, stateAfter, type HeatParams } from "./model";
import type { HeatLive } from "./Scene";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

export const useHeatingLab = createSimStore({ m: 0.5, P: 1000, T0: -20 } as HeatParams, {});

/** The whole run, ice to all steam, plays in about 30 s of real time. */
const PLAY_SECONDS = 30;
const warpFor = (p: HeatParams) => stages(p).boiled / p.P / PLAY_SECONDS;

function update(live: HeatLive, p: HeatParams, Q: number, t: number) {
  Object.assign(live, stateAfter(p, Q), { power: p.P, m: p.m, t });
}

export function HeatingLab() {
  const store = useHeatingLab;
  const p = store((s) => s.params);
  const [live] = useState<HeatLive>(() => ({ ...stateAfter(store.getState().params, 0), power: 1000, m: 0.5, dT: 0, t: 0 }));
  const [ts] = useState(() => new Series(1200));
  const el = useRef<HTMLDivElement>(null);

  useSimLoop(
    store,
    (t, _dt, pp) => {
      // Q = P t, spent on m c ΔT and m L in turn (model.ts)
      const tReal = t * warpFor(pp); // seconds of heating
      const Q = pp.P * tReal;
      update(live, pp, Q, t);
      ts.push(tReal / 60, live.T);
      if (Q > stages(pp).boiled * 1.03) store.getState().reset();
    },
    { el, onReset: (pp) => { update(live, pp, 0, 0); ts.clear(); } },
  );

  const set = (k: keyof HeatParams) => (v: number) => {
    store.getState().setParam(k, v);
    store.getState().reset();
  };
  const s = stages(p);
  const min = (q: number) => q / p.P / 60;

  return (
    <LabFrame
      ref={el}
      title="Heating ice"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene live={live} mode="heat" />}
      controls={
        <>
          <div className="grid gap-6">
            <Slider label="Mass of ice" symbol="m" value={p.m} min={0.1} max={1} step={0.05} digits={2} unit="kg" unitSpoken="kilograms" onChange={set("m")} />
            <Slider label="Heater power" symbol="P" value={p.P} min={200} max={2000} step={50} digits={0} unit="W" unitSpoken="watts" onChange={set("P")} />
            <Slider label="Starting temperature" symbol="T_0" value={p.T0} min={-30} max={0} step={1} digits={0} unit="°C" unitSpoken="degrees Celsius" onChange={set("T0")} />
          </div>
          <p className="num text-micro text-faint">Time is sped up: 1 s here = {(warpFor(p)).toFixed(0)} s of heating.</p>
        </>
      }
      readouts={
        <>
          <Readout symbol="T" label="Temperature" get={() => live.T} unit="°C" digits={1} accent="accent" />
          <Readout symbol="m_{\text{ice}}" label="Ice left" get={() => live.ice * 1000} unit="g" digits={0} />
          <Readout symbol="m_{\text{steam}}" label="Boiled away" get={() => live.steam * 1000} unit="g" digits={0} />
          <Readout symbol="Q" label="Heat supplied" get={() => live.Q / 1000} unit="kJ" digits={0} />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 grid content-start gap-2 md:col-span-5">
            <FormulaCard
              name="Heat for each stage"
              tex="Q = mc\,\Delta T \quad\text{or}\quad Q = mL"
              live={`\\text{melt: } ${(s.q2 / 1000).toFixed(0)}\\,\\text{kJ}\\ (${min(s.q2).toFixed(1)}\\ \\text{min}),\\quad \\text{boil: } ${(s.q4 / 1000).toFixed(0)}\\,\\text{kJ}\\ (${min(s.q4).toFixed(1)}\\ \\text{min})`}
              note="Boiling the water away takes more than five times as long as heating it from 0 °C to 100 °C."
            />
          </div>
          <div className="col-span-12 md:col-span-7">
            <LiveGraph
              ariaLabel="Temperature against time: rising lines separated by flat steps at 0 and 100 degrees."
              lines={[{ series: ts, quantity: "force", label: "T" }]}
              x={{ label: "Time", unit: "min", domain: [0, Math.ceil(min(s.boiled))] }}
              y={{ label: "Temperature", unit: "°C", domain: [-40, 120] }}
              height={240}
              redrawKey={JSON.stringify(p)}
            />
          </div>
        </div>
      }
    />
  );
}
