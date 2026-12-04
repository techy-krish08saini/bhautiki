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
import { G, balanced, centreOfMass, createStool, inertia, leverTorque, stepLever, stepStool, stoolEnergy } from "./model";
import type { RotMode } from "./Scene";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

type P = { mode: RotMode; m: number; r: number; torque: number; pushing: boolean; m1: number; d1: number; m2: number; d2: number };
export const useRotationLab = createSimStore({ mode: "stool", m: 2, r: 0.8, torque: 6, pushing: false, m1: 2, d1: 0.6, m2: 3, d2: 0.3 } as P, { com: true });

function restart(s: ReturnType<typeof createStool>, l: { angle: number; w: number }) {
  Object.assign(s, createStool());
  Object.assign(l, { angle: 0, w: 0 });
}

export function RotationLab() {
  const store = useRotationLab;
  const p = store((s) => s.params);
  const layers = store((s) => s.layers);
  const [stool] = useState(createStool);
  const [lever] = useState(() => ({ angle: 0, w: 0 }));
  const [ws] = useState(() => new Series(700));
  const [ls] = useState(() => new Series(700));
  const el = useRef<HTMLDivElement>(null);

  useSimLoop(
    store,
    (_t, dt, pp) => {
      if (pp.mode === "stool") {
        // τ = Iα while pushing; otherwise L = Iω stays fixed as the masses move (model.ts)
        stepStool(pp, stool, dt);
        const e = stoolEnergy(pp, stool);
        ws.push(stool.t, stool.omega);
        ls.push(stool.t, e.L);
      } else {
        stepLever(pp, lever, dt);
      }
    },
    {
      el,
      onReset: () => {
        restart(stool, lever);
        ws.clear();
        ls.clear();
      },
    },
  );

  const set = <K extends keyof P>(k: K, reset = true) => (v: P[K]) => {
    store.getState().setParam(k, v);
    if (reset) store.getState().reset();
  };
  const I = inertia(p.m, p.r);
  const lp = { m1: p.m1, d1: p.d1, m2: p.m2, d2: p.d2 };
  const t1 = p.m1 * G * p.d1, t2 = p.m2 * G * p.d2;

  return (
    <LabFrame
      ref={el}
      title={p.mode === "stool" ? "Spinning stool" : "Lever"}
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene mode={p.mode} stool={p} stoolState={stool} lever={lp} leverState={lever} showCom={layers.com} />}
      controls={
        <>
          <fieldset className="grid gap-2">
            <legend className="label-caps mb-1 text-faint">Set-up</legend>
            <div role="radiogroup" className="grid grid-cols-2 gap-px border border-rule bg-rule">
              {(["stool", "lever"] as RotMode[]).map((m) => (
                <button key={m} type="button" role="radio" aria-checked={p.mode === m} onClick={() => set("mode")(m)} className={`h-10 px-3 text-left text-small transition-colors ${p.mode === m ? "bg-fg text-bg" : "bg-bg text-muted hover:text-fg"}`}>
                  {m === "stool" ? "Spinning stool" : "Lever"}
                </button>
              ))}
            </div>
          </fieldset>
          {p.mode === "stool" ? (
            <div className="grid gap-6">
              <Slider label="Each mass" symbol="m" value={p.m} min={0.5} max={5} step={0.5} digits={1} unit="kg" unitSpoken="kilograms" onChange={set("m")} />
              <Slider label="Masses' radius (move while spinning)" symbol="r" value={p.r} min={0.1} max={1} step={0.01} digits={2} unit="m" unitSpoken="metres" onChange={set("r", false)} />
              <Slider label="Torque from a push" symbol="\tau" value={p.torque} min={0} max={20} step={0.5} digits={1} unit="N m" unitSpoken="newton metres" onChange={set("torque", false)} />
              <Toggle label="Push (apply the torque)" checked={p.pushing} onChange={(on) => set("pushing", false)(on)} />
            </div>
          ) : (
            <div className="grid gap-6">
              <Slider label="Left mass" symbol="m_1" value={p.m1} min={0.5} max={5} step={0.5} digits={1} unit="kg" onChange={set("m1", false)} />
              <Slider label="Left distance" symbol="d_1" value={p.d1} min={0.1} max={0.75} step={0.05} digits={2} unit="m" onChange={set("d1", false)} />
              <Slider label="Right mass" symbol="m_2" value={p.m2} min={0.5} max={5} step={0.5} digits={1} unit="kg" onChange={set("m2", false)} />
              <Slider label="Right distance" symbol="d_2" value={p.d2} min={0.1} max={0.75} step={0.05} digits={2} unit="m" onChange={set("d2", false)} />
              <Toggle label="Show centre of mass" checked={layers.com} onChange={(on) => store.getState().setLayer("com", on)} />
              <p className="flex items-baseline justify-between border-t border-fg pt-3">
                <span className="label-caps text-muted">Beam</span>
                <span className={`font-serif text-h5 ${balanced(lp) ? "" : "text-accent-text"}`}>{balanced(lp) ? "Balanced" : leverTorque(lp) > 0 ? "Tips left" : "Tips right"}</span>
              </p>
            </div>
          )}
        </>
      }
      readouts={
        p.mode === "stool" ? (
          <>
            <Readout symbol="I" label="Moment of inertia" get={() => stoolEnergy(store.getState().params, stool).I} unit="kg m²" digits={2} />
            <Readout symbol="\omega" label="Spin" get={() => stool.omega} unit="rad/s" digits={2} accent="second" />
            <Readout symbol="L" label="Angular momentum" get={() => stoolEnergy(store.getState().params, stool).L} unit="kg m²/s" digits={2} />
            <Readout symbol="K" label="Rotational KE" get={() => stoolEnergy(store.getState().params, stool).K} unit="J" digits={2} />
          </>
        ) : (
          <>
            <Readout symbol="\tau_1" label="Left torque" get={() => t1} unit="N m" digits={2} accent="accent" />
            <Readout symbol="\tau_2" label="Right torque" get={() => t2} unit="N m" digits={2} accent="accent" />
            <Readout symbol="X" label="Centre of mass" get={() => centreOfMass(lp)} unit="m" digits={3} />
          </>
        )
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 md:col-span-5">
            {p.mode === "stool" ? (
              <FormulaCard
                name="Conservation of angular momentum"
                tex="I_1\omega_1 = I_2\omega_2, \qquad I = I_0 + 2mr^2"
                live={`I = 1.5 + 2 \\times ${p.m} \\times ${p.r.toFixed(2)}^2 = ${I.toFixed(2)}\\ \\text{kg m}^2`}
                note="Pull the masses in while it spins: $I$ falls, $\omega$ rises, $L$ stays put. Push it, and $L$ grows."
              />
            ) : (
              <FormulaCard
                name="Principle of moments"
                tex="m_1 g\, d_1 = m_2 g\, d_2"
                live={`${p.m1} \\times 9.8 \\times ${p.d1.toFixed(2)} = ${t1.toFixed(2)},\\quad ${p.m2} \\times 9.8 \\times ${p.d2.toFixed(2)} = ${t2.toFixed(2)}\\ \\text{N m}`}
                note="Balanced when the torques are equal, which is when the centre of mass is over the pivot."
              />
            )}
          </div>
          {p.mode === "stool" && (
            <div className="col-span-12 grid gap-8 md:col-span-7 md:grid-cols-2">
              <LiveGraph ariaLabel="Spin against time." lines={[{ series: ws, quantity: "velocity", label: "ω" }]} x={{ label: "Time", unit: "s" }} y={{ label: "Spin ω", unit: "rad/s" }} window={10} height={180} redrawKey={p.m} />
              <LiveGraph ariaLabel="Angular momentum against time: flat unless a torque acts." lines={[{ series: ls, quantity: "position", label: "L" }]} x={{ label: "Time", unit: "s" }} y={{ label: "Angular momentum L", unit: "kg m²/s" }} window={10} height={180} redrawKey={p.m} />
            </div>
          )}
        </div>
      }
    />
  );
}
