"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { createSimStore, type Params, type SimStore } from "@/lib/sim/store";
import { useSimLoop } from "@/lib/sim/useSimLoop";
import { LabFrame } from "@/components/ui/LabFrame";
import { Slider } from "@/components/ui/Slider";
import { Readout } from "@/components/ui/LiveNumber";
import { FormulaCard } from "@/components/ui/FormulaCard";
import { LiveGraph } from "@/components/ui/LiveGraph";
import { harmonic, nearest, peakAmplitude, speed, type StringParams } from "./model";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

export const useStringLab = createSimStore({ f: 210, T: 80, L: 0.6, mu: 5 } as StringParams, { graph: true });

/** Real string frequencies are far too fast to see; the drawing is slowed to about one cycle per second. */
const SHOWN_HZ = 0.9;

/** The phase clock is plain mutable data read by the scene each frame. */
function advance(c: { theta: number }, dt: number) {
  c.theta += 2 * Math.PI * SHOWN_HZ * dt;
}

export function StringLab() {
  const store = useStringLab;
  const p = store((s) => s.params);
  const [clock] = useState(() => ({ theta: 0 }));
  const el = useRef<HTMLDivElement>(null);

  useSimLoop(store, (_t, dt) => advance(clock, dt), { el, onReset: () => Object.assign(clock, { theta: 0 }) });

  const set = (k: keyof StringParams) => (v: number) => store.getState().setParam(k, v);
  const v = speed(p);
  const f1 = harmonic(p, 1);
  const near = nearest(p);
  const resonant = near.off < 0.03;
  const fMax = 600;

  return (
    <LabFrame
      ref={el}
      title="Standing waves"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene p={p} mode="driven" clock={clock} />}
      controls={
        <>
          <p className="text-small text-muted">The string is shaken at one end. Find the frequencies where it settles into a standing wave. (The motion is slowed down so you can see it.)</p>
          <div className="grid gap-6">
            <Slider label="Driving frequency" symbol="f" value={p.f} min={20} max={fMax} step={1} digits={0} unit="Hz" unitSpoken="hertz" onChange={set("f")} />
            <Slider label="Tension" symbol="T" value={p.T} min={20} max={200} step={1} digits={0} unit="N" unitSpoken="newtons" onChange={set("T")} />
            <Slider label="Length" symbol="L" value={p.L} min={0.3} max={1.2} step={0.01} digits={2} unit="m" unitSpoken="metres" onChange={set("L")} />
            <Slider label="Mass per length" symbol="\mu" value={p.mu} min={1} max={10} step={0.1} digits={1} unit="g/m" unitSpoken="grams per metre" onChange={set("mu")} />
          </div>
          <p className="flex items-baseline justify-between gap-4 border-t border-fg pt-3">
            <span className="label-caps text-muted">On the string</span>
            <span className={`text-right font-serif text-h5 ${resonant ? "text-accent-text" : ""}`}>
              {resonant ? `Harmonic ${near.n}: ${near.n + 1} nodes` : "No standing wave"}
            </span>
          </p>
        </>
      }
      readouts={
        <>
          <Readout symbol="v" label="Wave speed" get={() => speed(store.getState().params)} unit="m/s" digits={1} accent="second" />
          <Readout symbol="f_1" label="Fundamental" get={() => harmonic(store.getState().params, 1)} unit="Hz" digits={1} />
          <Readout symbol="\lambda" label="Wavelength at f" get={() => speed(store.getState().params) / store.getState().params.f} unit="m" digits={3} />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 grid content-start gap-2 md:col-span-6">
            <FormulaCard
              name="Wave speed on a string"
              tex="v = \sqrt{\dfrac{T}{\mu}}"
              live={`v = \\sqrt{\\dfrac{${p.T.toFixed(0)}}{${(p.mu / 1000).toFixed(4)}}} = ${v.toFixed(1)}\\,\\text{m/s}`}
            />
            <FormulaCard
              name="Natural frequencies"
              tex="f_n = \dfrac{n\,v}{2L}"
              live={`f_1 = \\dfrac{${v.toFixed(1)}}{2 \\times ${p.L.toFixed(2)}} = ${f1.toFixed(1)}\\,\\text{Hz};\\quad f_2 = ${(2 * f1).toFixed(0)},\\ f_3 = ${(3 * f1).toFixed(0)}\\ \\text{Hz}`}
              note="Only these frequencies fit a whole number of half-wavelengths between the fixed ends."
            />
          </div>
          <div className="col-span-12 md:col-span-6">
            <LiveGraph
              ariaLabel="Amplitude of the string against driving frequency: sharp peaks at each harmonic."
              curves={[{ label: "amplitude", quantity: "force", samples: 900, f: (f) => peakAmplitude({ ...p, f }) * 100 }]}
              marker={() => [p.f, peakAmplitude(p) * 100]}
              x={{ label: "Driving frequency", unit: "Hz", domain: [0, fMax] }}
              y={{ label: "Amplitude", unit: "% of L", domain: [0, 15] }}
              height={220}
              redrawKey={`${p.f}-${p.T}-${p.L}-${p.mu}`}
            />
          </div>
        </div>
      }
    />
  );
}
