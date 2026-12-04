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
import { createGas, idealPressure, kineticTemperature, maxwell, rmsSpeed, setSide, setTemperature, speeds, stepGas, type Gas } from "./model";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

/** Simulation temperature unit: T = 1 corresponds to 150 K (k = 1, m = 1). */
const K_PER_UNIT = 150;
type P = { TK: number; N: number; side: number };
export const useGasLab = createSimStore({ TK: 300, N: 300, side: 4 } as P, {});

const BINS = 24;

export function GasLab() {
  const store = useGasLab;
  const p = store((s) => s.params);
  const gas = useRef<Gas>(createGas({ N: 300, T: 2, side: 4 }, 1));
  const [hist] = useState(() => new Series(BINS + 2));
  const lastHist = useRef(0);
  const el = useRef<HTMLDivElement>(null);
  const vMax = 3.2 * Math.sqrt(p.TK / K_PER_UNIT);

  useSimLoop(
    store,
    (t, dt, pp) => {
      const g = gas.current;
      const T = pp.TK / K_PER_UNIT;
      if (Math.abs(g.T - T) > 1e-9) setTemperature(g, T); // rescale speeds by √(T_new/T_old)
      if (Math.abs(g.side - pp.side) > 1e-9) setSide(g, pp.side);
      stepGas(g, dt * 0.8, 1.5);
      if (t - lastHist.current > 0.5) {
        lastHist.current = t;
        // Speed histogram as a probability density, to compare with Maxwell's curve.
        const sp = speeds(g);
        const vm = 3.2 * Math.sqrt(T);
        const counts = new Array(BINS).fill(0);
        for (const v of sp) counts[Math.min(BINS - 1, Math.floor((v / vm) * BINS))]++;
        hist.clear();
        counts.forEach((c, i) => hist.push(((i + 0.5) / BINS) * vm, c / (g.n * (vm / BINS))));
      }
    },
    {
      el,
      onReset: (pp) => {
        gas.current = createGas({ N: pp.N, T: pp.TK / K_PER_UNIT, side: pp.side }, Math.floor(Math.random() * 1e6));
        hist.clear();
      },
    },
  );

  const set = (k: keyof P, reset = false) => (v: number) => {
    store.getState().setParam(k, v);
    if (reset) store.getState().reset();
  };

  return (
    <LabFrame
      ref={el}
      title="Molecules in a box"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene gas={gas} />}
      controls={
        <>
          <div className="grid gap-6">
            <Slider label="Temperature" symbol="T" value={p.TK} min={60} max={1200} step={10} digits={0} unit="K" unitSpoken="kelvin" onChange={set("TK")} />
            <Slider label="Number of molecules" symbol="N" value={p.N} min={20} max={600} step={10} digits={0} onChange={set("N", true)} />
            <Slider label="Box size" symbol="a" value={p.side} min={2.5} max={5} step={0.1} digits={1} unit="units" onChange={set("side")} hint="Volume V = a³." />
          </div>
          <p className="text-micro text-faint">Simulation units: k = 1 and each molecule has mass 1. Pressure is counted from the bounces, not calculated.</p>
        </>
      }
      readouts={
        <>
          <Readout symbol="P_{\text{measured}}" label="From bounces" get={() => gas.current.pressure} digits={2} accent="accent" />
          <Readout symbol="NkT/V" label="Kinetic theory" get={() => idealPressure({ N: gas.current.n, T: kineticTemperature(gas.current), side: gas.current.side })} digits={2} />
          <Readout symbol="v_{\text{rms}}" label="rms speed" get={() => rmsSpeed(gas.current)} digits={2} accent="second" />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 grid content-start gap-2 md:col-span-5">
            <FormulaCard
              name="Pressure of an ideal gas"
              tex="P = \dfrac{NkT}{V}, \qquad v_{\text{rms}} = \sqrt{\dfrac{3kT}{m}}"
              note="Double the temperature: each molecule hits √2 times harder and √2 times more often, so the pressure doubles."
            />
          </div>
          <div className="col-span-12 md:col-span-7">
            <LiveGraph
              ariaLabel="The spread of molecular speeds, measured, against Maxwell's curve."
              curves={[{ label: "Maxwell", quantity: "neutral", f: (v) => maxwell(v, p.TK / K_PER_UNIT) }]}
              lines={[{ series: hist, quantity: "velocity", label: "measured" }]}
              x={{ label: "Speed", unit: "sim units", domain: [0, vMax] }}
              y={{ label: "Fraction per unit speed" }}
              height={220}
              redrawKey={p.TK}
            />
          </div>
        </div>
      }
    />
  );
}
