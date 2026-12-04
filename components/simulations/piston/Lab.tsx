"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { createSimStore, type Params, type SimStore } from "@/lib/sim/store";
import { useSimLoop } from "@/lib/sim/useSimLoop";
import { LabFrame } from "@/components/ui/LabFrame";
import { Slider } from "@/components/ui/Slider";
import { Readout } from "@/components/ui/LiveNumber";
import { FormulaCard } from "@/components/ui/FormulaCard";
import { along, cycleHeatIn, type PistonParams, type Process } from "./model";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

export const usePistonLab = createSimStore({ process: "isothermal", ratio: 2 } as PistonParams, {});

const PROCESSES: { id: Process; label: string }[] = [
  { id: "isothermal", label: "Isothermal" },
  { id: "adiabatic", label: "Adiabatic" },
  { id: "isobaric", label: "Isobaric" },
  { id: "isochoric", label: "Isochoric" },
  { id: "cycle", label: "A full cycle" },
];

/** The process plays over 5 s, holds for 1.5 s, then repeats. */
function setS(live: { s: number }, t: number) {
  live.s = Math.min(1, (t % 6.5) / 5);
}

export function PistonLab() {
  const store = usePistonLab;
  const p = store((s) => s.params);
  const [live] = useState(() => ({ s: 0 }));
  const el = useRef<HTMLDivElement>(null);

  useSimLoop(store, (t) => setS(live, t), { el, onReset: () => setS(live, 0) });

  const set = <K extends keyof PistonParams>(k: K) => (v: PistonParams[K]) => {
    store.getState().setParam(k, v);
    store.getState().reset();
  };
  const end = along(p, 1);
  const isochoric = p.process === "isochoric";
  const eff = p.process === "cycle" ? end.W / cycleHeatIn(p.ratio) : 0;
  const f = (x: number) => (Math.abs(x) < 0.05 ? "0" : x.toFixed(0));

  return (
    <LabFrame
      ref={el}
      title="Gas in a cylinder"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene p={p} live={live} />}
      controls={
        <>
          <fieldset className="grid gap-2">
            <legend className="label-caps mb-1 text-faint">Process</legend>
            <div role="radiogroup" className="grid grid-cols-2 gap-px border border-rule bg-rule">
              {PROCESSES.map((x) => (
                <button key={x.id} type="button" role="radio" aria-checked={p.process === x.id} onClick={() => set("process")(x.id)} className={`h-10 px-3 text-left text-small transition-colors ${p.process === x.id ? "bg-fg text-bg" : "bg-bg text-muted hover:text-fg"}`}>
                  {x.label}
                </button>
              ))}
            </div>
          </fieldset>
          <Slider
            label={isochoric ? "Final temperature ÷ start" : p.process === "cycle" ? "Largest volume ÷ smallest" : "Final volume ÷ start"}
            symbol={isochoric ? "T_2/T_1" : "V_2/V_1"}
            value={p.ratio}
            min={p.process === "cycle" ? 1.2 : 0.4}
            max={2}
            step={0.05}
            digits={2}
            onChange={(v) => set("ratio")(v)}
            hint="Below 1 means compression (or cooling)."
          />
        </>
      }
      readouts={
        <>
          <Readout symbol="P" label="Pressure" get={() => along(store.getState().params, live.s).P / 1000} unit="kPa" digits={1} />
          <Readout symbol="V" label="Volume" get={() => along(store.getState().params, live.s).V * 1000} unit="L" digits={3} />
          <Readout symbol="T" label="Temperature" get={() => along(store.getState().params, live.s).T} unit="K" digits={1} accent="accent" />
          <Readout symbol="\Delta W" label="Work by gas" get={() => along(store.getState().params, live.s).W} unit="J" digits={1} />
          <Readout symbol="\Delta Q" label="Heat in" get={() => along(store.getState().params, live.s).Q} unit="J" digits={1} />
          <Readout symbol="\Delta U" label="Internal energy" get={() => along(store.getState().params, live.s).dU} unit="J" digits={1} />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 md:col-span-6">
            <FormulaCard
              name="First law, for the whole process"
              tex="\Delta Q = \Delta U + \Delta W"
              live={`${f(end.Q)}\\,\\text{J} = ${f(end.dU)}\\,\\text{J} + ${f(end.W)}\\,\\text{J}`}
              note={
                p.process === "cycle"
                  ? `Over a full cycle the gas ends where it began, so $\\Delta U = 0$ and the net work equals the net heat. Efficiency $\\eta = W/Q_{\\text{in}} = ${(eff * 100).toFixed(1)}\\%$.`
                  : "The shaded area on the P–V diagram is the work. Compare the four processes for the same change in volume."
              }
            />
          </div>
        </div>
      }
    />
  );
}
