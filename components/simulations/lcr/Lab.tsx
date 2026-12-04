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
import { analyse, qFactor, resonance, type LcrParams } from "./model";
import { SCREEN_OMEGA, createLcrLive, type LcrLive } from "./Scene";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

export const useLcrLab = createSimStore({ V: 10, f: 100, R: 10, L: 100, C: 10, useL: true, useC: true } as LcrParams, {});

function tick(live: LcrLive, p: LcrParams, dt: number) {
  Object.assign(live.p, p);
  live.theta += SCREEN_OMEGA * dt;
  // Full radius = the largest current this R allows (at resonance)
  live.Iref = (p.V * Math.SQRT2) / p.R;
}

export function LcrLab() {
  const store = useLcrLab;
  const p = store((s) => s.params);
  const [live] = useState(() => createLcrLive(p));
  const el = useRef<HTMLDivElement>(null);
  useSimLoop(store, (_t, dt, pp) => tick(live, pp, dt), { el });

  const set = (k: keyof LcrParams) => (v: number | boolean) => store.getState().setParam(k, v as never);
  const a = analyse(p);
  const f0 = resonance(p);
  const both = p.useL && p.useC;
  const get = (k: "XL" | "XC" | "Z") => () => analyse(live.p)[k];

  return (
    <LabFrame
      ref={el}
      title="An LCR circuit"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene mode="phasor" live={live} />}
      controls={
        <>
          <div className="grid gap-6">
            <Slider label="Frequency" symbol="f" value={p.f} min={10} max={500} step={1} digits={0} unit="Hz" unitSpoken="hertz" onChange={set("f")} />
            <Slider label="Resistance" symbol="R" value={p.R} min={2} max={100} step={1} digits={0} unit="Ω" unitSpoken="ohms" onChange={set("R")} />
            <Slider label="Inductance" symbol="L" value={p.L} min={10} max={300} step={5} digits={0} unit="mH" unitSpoken="millihenries" onChange={set("L")} />
            <Slider label="Capacitance" symbol="C" value={p.C} min={1} max={50} step={0.5} digits={1} unit="µF" unitSpoken="microfarads" onChange={set("C")} />
          </div>
          <div className="grid">
            <Toggle label="Include the inductor" quantity="force" dashed checked={p.useL} onChange={set("useL")} />
            <Toggle label="Include the capacitor" quantity="force" dashed checked={p.useC} onChange={set("useC")} />
          </div>
          <p className="text-micro text-faint">Source: 10 V rms. The phasors turn once every 2 s on screen; the real circuit turns f times a second.</p>
        </>
      }
      readouts={
        <>
          <Readout symbol="X_L" label="Inductive reactance" get={get("XL")} unit="Ω" digits={1} />
          <Readout symbol="X_C" label="Capacitive reactance" get={get("XC")} unit="Ω" digits={1} />
          <Readout symbol="Z" label="Impedance" get={get("Z")} unit="Ω" digits={1} accent="accent" />
          <Readout symbol="I_{\text{rms}}" label="Current" get={() => analyse(live.p).Irms * 1000} unit="mA" digits={0} accent="second" />
          <Readout symbol="\phi" label="Current lags by" get={() => (analyse(live.p).phi * 180) / Math.PI} unit="°" digits={1} />
          <Readout symbol="P" label="Average power" get={() => analyse(live.p).power} unit="W" digits={2} />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 grid content-start gap-4 md:col-span-5">
            <FormulaCard
              name="Impedance and phase"
              tex="Z = \sqrt{R^2 + (X_L - X_C)^2}, \qquad \tan\phi = \dfrac{X_L - X_C}{R}"
              live={`Z = \\sqrt{${p.R}^2 + (${a.XL.toFixed(1)} - ${a.XC.toFixed(1)})^2} = ${a.Z.toFixed(1)}\\,\\Omega`}
            />
            <FormulaCard
              name="Resonance"
              tex="f_0 = \dfrac{1}{2\pi\sqrt{LC}}"
              live={both ? `f_0 = ${f0.toFixed(0)}\\,\\text{Hz},\\quad Q = ${qFactor(p).toFixed(1)}` : "\\text{Include both L and C.}"}
              note="At f₀ the voltages across L and C are equal and opposite and cancel: only R limits the current. They can each be much larger than the source voltage."
            />
          </div>
          <div className="col-span-12 md:col-span-7">
            <LiveGraph
              ariaLabel="The rms current against frequency. With both L and C it has a sharp peak at the resonant frequency."
              curves={[{ label: "I_rms(f)", quantity: "velocity", f: (f) => analyse({ ...p, f: Math.max(f, 1) }).Irms * 1000 }]}
              marker={() => [live.p.f, analyse(live.p).Irms * 1000]}
              x={{ label: "Frequency", unit: "Hz", domain: [10, 500] }}
              y={{ label: "Current", unit: "mA", domain: [0, Math.ceil((p.V / p.R) * 1000 * 1.1 / 50) * 50] }}
              height={240}
              redrawKey={JSON.stringify(p)}
            />
          </div>
        </div>
      }
    />
  );
}
