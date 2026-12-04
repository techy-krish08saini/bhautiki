"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { createSimStore, type Params, type SimStore } from "@/lib/sim/store";
import { useSimLoop } from "@/lib/sim/useSimLoop";
import { Series } from "@/lib/sim/series";
import { LabFrame } from "@/components/ui/LabFrame";
import { Slider } from "@/components/ui/Slider";
import { Toggle } from "@/components/ui/Toggle";
import { Readout } from "@/components/ui/LiveNumber";
import { FormulaCard } from "@/components/ui/FormulaCard";
import { LiveGraph } from "@/components/ui/LiveGraph";
import { coilAt, createCoilState, fluxAt, peakEmf, type CoilParams, type Motion } from "./model";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

export const useInductionLab = createSimStore(
  { N: 200, m: 5, speed: 0.6, flip: false, motion: "oscillate" } as CoilParams,
  { graphs: true },
);

const MOTIONS: { id: Motion; label: string }[] = [
  { id: "oscillate", label: "Through the coil" },
  { id: "spin", label: "Spinning inside (dynamo)" },
];

export function InductionLab() {
  const store = useInductionLab;
  const p = store((s) => s.params);
  const [live] = useState(createCoilState);
  const [fs] = useState(() => new Series(600));
  const [es] = useState(() => new Series(600));
  const el = useRef<HTMLDivElement>(null);

  useSimLoop(
    store,
    (t, _dt, pp) => {
      // Exact: Φ(z) = μ₀ m a² / 2(a² + z²)^{3/2}, ε = −N dΦ/dt (model.ts)
      coilAt(pp, t, live);
      fs.push(t, (pp.N * live.phi) * 1000); // mWb
      es.push(t, live.emf * 1000); // mV
    },
    {
      el,
      onReset: () => {
        fs.clear();
        es.clear();
      },
    },
  );

  const set = <K extends keyof CoilParams>(k: K) => (v: CoilParams[K]) => {
    store.getState().setParam(k, v);
    store.getState().reset();
  };
  const spin = p.motion === "spin";
  const peak = peakEmf(p) * 1000;
  const phi0 = fluxAt(p.m, 0);

  return (
    <LabFrame
      ref={el}
      title="Magnet and coil"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene p={p} live={live} />}
      controls={
        <>
          <fieldset className="grid gap-2">
            <legend className="label-caps mb-1 text-faint">The magnet moves</legend>
            <div role="radiogroup" className="grid grid-cols-2 gap-px border border-rule bg-rule">
              {MOTIONS.map((m) => (
                <button key={m.id} type="button" role="radio" aria-checked={p.motion === m.id} onClick={() => set("motion")(m.id)} className={`h-10 px-3 text-left text-small transition-colors ${p.motion === m.id ? "bg-fg text-bg" : "bg-bg text-muted hover:text-fg"}`}>
                  {m.label}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-6">
            <Slider label="Turns" symbol="N" value={p.N} min={10} max={500} step={10} digits={0} onChange={(v) => set("N")(v)} />
            <Slider label="Magnet strength" symbol="m" value={p.m} min={1} max={20} step={0.5} digits={1} unit="A m²" unitSpoken="ampere square metres" onChange={(v) => set("m")(v)} />
            {spin ? (
              <Slider label="Spin rate" symbol="f" value={p.speed} min={0.5} max={10} step={0.5} digits={1} unit="rev/s" unitSpoken="revolutions per second" onChange={(v) => set("speed")(v)} />
            ) : (
              <Slider label="Top speed" symbol="v" value={p.speed} min={0.1} max={2} step={0.05} digits={2} unit="m/s" unitSpoken="metres per second" onChange={(v) => set("speed")(v)} />
            )}
          </div>
          <Toggle label="Reverse the magnet" checked={p.flip} onChange={(on) => set("flip")(on)} />
        </>
      }
      readouts={
        <>
          <Readout symbol="N\Phi" label="Flux linkage" get={() => p.N * live.phi * 1000} unit="mWb" digits={3} />
          <Readout symbol="\varepsilon" label="Induced EMF" get={() => live.emf * 1000} unit="mV" digits={1} accent="accent" />
          <Readout symbol="I" label="Current" get={() => live.current * 1000} unit="mA" digits={1} />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 md:col-span-5">
            {spin ? (
              <FormulaCard
                name="EMF of a spinning magnet (AC generator)"
                tex="\varepsilon = N\Phi_0\,\omega\sin\omega t"
                live={`\\varepsilon_{\\max} = ${p.N} \\times ${(phi0 * 1e6).toFixed(1)}\\times10^{-6} \\times 2\\pi \\times ${p.speed.toFixed(1)} = ${peak.toFixed(1)}\\,\\text{mV}`}
                note="Double the spin rate and both the frequency and the size of the EMF double."
              />
            ) : (
              <FormulaCard
                name="Faraday's law"
                tex="\varepsilon = -N\,\dfrac{d\Phi}{dt}"
                live={`\\varepsilon_{\\max} \\approx ${peak.toFixed(1)}\\,\\text{mV} \\text{ at } v = ${p.speed.toFixed(2)}\\,\\text{m/s},\\ N = ${p.N}`}
                note="The EMF is largest where the flux changes fastest (just before and after the centre) and zero when the magnet is momentarily still."
              />
            )}
          </div>
          <div className="col-span-12 grid gap-8 md:col-span-7 md:grid-cols-2">
            <LiveGraph ariaLabel="Flux linkage against time." lines={[{ series: fs, quantity: "field", label: "NΦ" }]} x={{ label: "Time", unit: "s" }} y={{ label: "Flux linkage", unit: "mWb" }} window={4} height={190} redrawKey={JSON.stringify(p)} />
            <LiveGraph ariaLabel="Induced EMF against time: it is the negative slope of the flux graph." lines={[{ series: es, quantity: "force", label: "ε" }]} x={{ label: "Time", unit: "s" }} y={{ label: "EMF", unit: "mV" }} window={4} height={190} redrawKey={JSON.stringify(p)} />
          </div>
        </div>
      }
    />
  );
}
