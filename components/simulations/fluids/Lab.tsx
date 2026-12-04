"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { createSimStore, type Params, type SimStore } from "@/lib/sim/store";
import { useSimLoop } from "@/lib/sim/useSimLoop";
import { LabFrame } from "@/components/ui/LabFrame";
import { Slider } from "@/components/ui/Slider";
import { Toggle } from "@/components/ui/Toggle";
import { Readout } from "@/components/ui/LiveNumber";
import { FormulaCard } from "@/components/ui/FormulaCard";
import { LiveGraph } from "@/components/ui/LiveGraph";
import { PA, effluxSpeed, jetRange, pressureAt, type TankParams } from "./model";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

export const useFluidsLab = createSimStore({ H: 3, S: 1, h1: 0.8, h2: 2.2 } as TankParams, { arrows: true });

function tick(c: { t: number }, dt: number) {
  c.t += dt;
}

export function FluidsLab() {
  const store = useFluidsLab;
  const p = store((s) => s.params);
  const layers = store((s) => s.layers);
  const [clock] = useState(() => ({ t: 0 }));
  const el = useRef<HTMLDivElement>(null);

  useSimLoop(store, (_t, dt) => tick(clock, dt), { el });

  const set = (k: keyof TankParams) => (v: number) => {
    const next = { ...store.getState().params, [k]: v };
    // A hole cannot be below the bottom of the tank.
    next.h1 = Math.min(next.h1, next.H - 0.05);
    next.h2 = Math.min(next.h2, next.H - 0.05);
    for (const key of Object.keys(next) as (keyof TankParams)[]) store.getState().setParam(key, next[key]);
  };
  const best = Math.min(p.H, (p.S + p.H) / 2);

  return (
    <LabFrame
      ref={el}
      title="Holes in a tank"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene mode="tank" tank={p} pipeP={{ v1: 1, ratio: 2, P1: 20000 }} clock={clock} arrows={layers.arrows} />}
      controls={
        <>
          <div className="grid gap-6">
            <Slider label="Water depth" symbol="H" value={p.H} min={1} max={4} step={0.1} digits={1} unit="m" unitSpoken="metres" onChange={set("H")} />
            <Slider label="Height of the stand" symbol="S" value={p.S} min={0} max={3} step={0.1} digits={1} unit="m" unitSpoken="metres" onChange={set("S")} />
            <Slider label="Upper hole, depth" symbol="h_1" value={p.h1} min={0.1} max={p.H - 0.05} step={0.05} digits={2} unit="m" unitSpoken="metres" onChange={set("h1")} />
            <Slider label="Lower hole, depth" symbol="h_2" value={p.h2} min={0.1} max={p.H - 0.05} step={0.05} digits={2} unit="m" unitSpoken="metres" onChange={set("h2")} />
          </div>
          <Toggle label="Show the water's push on the wall" checked={layers.arrows} onChange={(on) => store.getState().setLayer("arrows", on)} />
        </>
      }
      readouts={
        <>
          <Readout symbol="v_1" label="Upper jet" get={() => effluxSpeed(store.getState().params.h1)} unit="m/s" digits={2} accent="second" />
          <Readout symbol="v_2" label="Lower jet" get={() => effluxSpeed(store.getState().params.h2)} unit="m/s" digits={2} accent="second" />
          <Readout symbol="P_2 - P_a" label="Gauge pressure at h₂" get={() => (pressureAt(store.getState().params.h2) - PA) / 1000} unit="kPa" digits={1} accent="accent" />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 grid content-start gap-2 md:col-span-6">
            <FormulaCard
              name="Speed of efflux (Torricelli)"
              tex="v = \sqrt{2gh}"
              live={`v_2 = \\sqrt{2 \\times 9.8 \\times ${p.h2.toFixed(2)}} = ${effluxSpeed(p.h2).toFixed(2)}\\,\\text{m/s}`}
              note="The water leaves as fast as if it had fallen freely from the surface to the hole."
            />
            <FormulaCard
              name="How far the jet lands"
              tex="x = 2\sqrt{h\,(S + H - h)}"
              live={`x_2 = 2\\sqrt{${p.h2.toFixed(2)} \\times ${(p.S + p.H - p.h2).toFixed(2)}} = ${jetRange(p, p.h2).toFixed(2)}\\,\\text{m}`}
              note="Deeper holes squirt faster but start lower. The furthest jet comes from depth $h = (S + H)/2$, when the tank is tall enough."
            />
          </div>
          <div className="col-span-12 md:col-span-6">
            <LiveGraph
              ariaLabel="How far a jet lands against the depth of its hole. It rises to a peak and falls again."
              curves={[{ label: "range", quantity: "velocity", f: (h) => (h > p.H ? NaN : jetRange(p, h)) }]}
              marker={() => [p.h2, jetRange(p, p.h2)]}
              x={{ label: "Depth of hole", unit: "m", domain: [0, p.H] }}
              y={{ label: "Range", unit: "m", domain: [0, Math.ceil(p.S + p.H) + 0.5] }}
              height={220}
              redrawKey={`${p.H}-${p.S}-${p.h2}`}
            />
            <p className="mt-2 text-micro text-faint">Best hole for these settings: {best.toFixed(2)} m deep.</p>
          </div>
        </div>
      }
    />
  );
}
