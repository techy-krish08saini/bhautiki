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
import { MATERIALS, area, createWire, limits, load, permanentSet, stressAt, type MaterialId, type WireParams } from "./model";
import type { WireLive } from "./Scene";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

export const useWireLab = createSimStore({ material: "steel", F: 100, d: 1, L: 2 } as WireParams, {});

const fresh = (): WireLive => ({ ...createWire(), F: 0, brokeAt: 0, t: 0 });
function restart(w: WireLive) {
  Object.assign(w, fresh());
}

/**
 * The load moves smoothly toward the slider's value (a sixth of the breaking
 * load per second), so loading and unloading can be watched.
 */
function advance(w: WireLive, p: WireParams, dt: number) {
  w.t += dt;
  const rate = limits(p).breaking / 6;
  const diff = p.F - w.F;
  w.F += Math.sign(diff) * Math.min(Math.abs(diff), rate * dt);
  const was = w.broken;
  load(p, w, w.F);
  if (w.broken && !was) w.brokeAt = w.t;
}

export function WireLab() {
  const store = useWireLab;
  const p = store((s) => s.params);
  const [w] = useState(fresh);
  const [path] = useState(() => new Series(1500));
  const el = useRef<HTMLDivElement>(null);

  useSimLoop(
    store,
    (_t, dt, pp) => {
      advance(w, pp, dt);
      if (!w.broken) path.push(w.strain * 100, w.stress / 1e6);
    },
    {
      el,
      onReset: () => {
        restart(w);
        path.clear();
      },
    },
  );

  const m = MATERIALS[p.material];
  const lim = limits(p);
  const setReset = <K extends keyof WireParams>(k: K) => (v: WireParams[K]) => {
    store.getState().setParam(k, v);
    store.getState().reset();
  };
  const sigma = p.F / area(p.d);
  const dLmm = (sigma / m.Y) * p.L * 1000;

  return (
    <LabFrame
      ref={el}
      title="Stretching a wire"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene p={p} live={w} />}
      controls={
        <>
          <fieldset className="grid gap-2">
            <legend className="label-caps mb-1 text-faint">Material</legend>
            <div role="radiogroup" className="grid grid-cols-3 gap-px border border-rule bg-rule">
              {(Object.keys(MATERIALS) as MaterialId[]).map((id) => (
                <button key={id} type="button" role="radio" aria-checked={p.material === id} onClick={() => setReset("material")(id)} className={`h-10 px-3 text-left text-small transition-colors ${p.material === id ? "bg-fg text-bg" : "bg-bg text-muted hover:text-fg"}`}>
                  {MATERIALS[id].name}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-6">
            <Slider label="Load" symbol="F" value={Math.min(p.F, Math.round(lim.breaking * 1.1))} min={0} max={Math.round(lim.breaking * 1.1)} step={1} digits={0} unit="N" unitSpoken="newtons" onChange={(v) => store.getState().setParam("F", v)} hint={`Elastic limit at ${lim.elastic.toFixed(0)} N; breaks at ${lim.breaking.toFixed(0)} N. Lower the load to see what stays stretched.`} />
            <Slider label="Diameter" symbol="d" value={p.d} min={0.5} max={2} step={0.1} digits={1} unit="mm" unitSpoken="millimetres" onChange={setReset("d")} />
            <Slider label="Length" symbol="L" value={p.L} min={0.5} max={2} step={0.1} digits={1} unit="m" unitSpoken="metres" onChange={setReset("L")} />
          </div>
          {w.broken && <p className="font-serif text-h5 text-accent-text">The wire has broken. Press Reset for a new one.</p>}
        </>
      }
      readouts={
        <>
          <Readout symbol="\sigma" label="Stress" get={() => w.stress / 1e6} unit="MPa" digits={1} accent="accent" />
          <Readout symbol="\varepsilon" label="Strain" get={() => w.strain * 100} unit="%" digits={4} />
          <Readout symbol="\Delta L" label="Extension" get={() => w.strain * p.L * 1000} unit="mm" digits={3} />
          <Readout symbol="\varepsilon_p" label="Permanent set" get={() => permanentSet(store.getState().params, w) * p.L * 1000} unit="mm" digits={3} />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 md:col-span-5">
            <FormulaCard
              name="Young's modulus (within the elastic limit)"
              tex="\Delta L = \dfrac{FL}{AY}"
              live={`\\Delta L = \\dfrac{${p.F.toFixed(0)} \\times ${p.L.toFixed(1)}}{${(area(p.d) * 1e6).toFixed(3)}\\times10^{-6} \\times ${(m.Y / 1e9).toFixed(0)}\\times10^{9}} = ${dLmm.toFixed(3)}\\,\\text{mm}`}
              note={p.F > lim.elastic ? "This load is past the elastic limit, so Hooke's law no longer gives the extension. Read it from the curve." : "Valid while the load stays below the elastic limit."}
            />
          </div>
          <div className="col-span-12 md:col-span-7">
            <LiveGraph
              ariaLabel="Stress against strain: the material's curve, and the path this wire has taken, including straight unloading lines."
              curves={[{ label: "loading curve", quantity: "neutral", samples: 300, f: (e) => stressAt(p.material, e / 100) / 1e6 }]}
              lines={[{ series: path, quantity: "force", label: "this wire" }]}
              x={{ label: "Strain", unit: "%", domain: [0, m.fracture * 100] }}
              y={{ label: "Stress", unit: "MPa", domain: [0, Math.ceil((m.ultimate * 1.1) / 1e7) * 10] }}
              height={240}
              redrawKey={`${p.material}-${p.d}`}
            />
          </div>
        </div>
      }
    />
  );
}
