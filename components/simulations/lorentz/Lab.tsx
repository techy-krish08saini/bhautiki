"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { createSimStore, type Params, type SimStore } from "@/lib/sim/store";
import { useSimLoop } from "@/lib/sim/useSimLoop";
import { LabFrame } from "@/components/ui/LabFrame";
import { Slider } from "@/components/ui/Slider";
import { Toggle } from "@/components/ui/Toggle";
import { Choice } from "@/components/ui/Choice";
import { Readout } from "@/components/ui/LiveNumber";
import { FormulaCard } from "@/components/ui/FormulaCard";
import { launch, period, pitch, radius, selectorSpeed, type ParticleParams } from "./model";
import { advanceParticle, createLorentzLive, type LorentzLive } from "./Scene";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

type P = Omit<ParticleParams, "sign"> & { charge: "pos" | "neg" };
export const useLorentzLab = createSimStore({ v: 1, theta: 90, B: 0.05, E: 0, charge: "pos" } as P, { force: true });

const toParticle = (p: P): ParticleParams => ({ v: p.v, theta: p.theta, B: p.B, E: p.E, sign: p.charge === "pos" ? 1 : -1 });

function relaunch(live: LorentzLive, p: P) {
  Object.assign(live.p, toParticle(p));
  Object.assign(live.s, launch(live.p));
}

function sync(live: LorentzLive, p: P) {
  // Fields can change in flight; speed, angle and charge relaunch (see the sliders).
  live.p.B = p.B;
  live.p.E = p.E;
}

export function LorentzLab() {
  const store = useLorentzLab;
  const p = store((s) => s.params);
  const layers = store((s) => s.layers);
  const [live] = useState(() => createLorentzLive(toParticle(p)));
  const el = useRef<HTMLDivElement>(null);

  useSimLoop(
    store,
    (_t, dt, pp) => {
      sync(live, pp);
      advanceParticle(live, dt);
    },
    { el, onReset: (pp) => relaunch(live, pp) },
  );

  const set = (k: keyof P, restart = false) => (v: number | string) => {
    store.getState().setParam(k, v as never);
    if (restart) store.getState().reset();
  };
  const pp = toParticle(p);
  const r = radius(pp) * 100;
  const vSel = selectorSpeed(pp) / 1e5;

  return (
    <LabFrame
      ref={el}
      title="A charge in E and B fields"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene mode="particle" live={live} showForce={layers.force} />}
      controls={
        <>
          <Choice
            label="Particle (proton mass)"
            value={p.charge}
            options={[{ id: "pos", label: "Positive ion" }, { id: "neg", label: "Negative ion" }]}
            onChange={(c) => set("charge", true)(c)}
          />
          <div className="grid gap-6">
            <Slider label="Speed" symbol="v" value={p.v} min={0.5} max={3} step={0.05} digits={2} unit="×10⁵ m/s" unitSpoken="times ten to the five metres per second" onChange={set("v", true)} />
            <Slider label="Angle to B" symbol="\theta" value={p.theta} min={0} max={90} step={1} digits={0} unit="°" unitSpoken="degrees" onChange={set("theta", true)} hint="90°: a circle. Less: a helix along B." />
            <Slider label="Magnetic field" symbol="B" value={p.B} min={0.02} max={0.1} step={0.005} digits={3} unit="T" unitSpoken="tesla" onChange={set("B")} />
            <Slider label="Electric field" symbol="E" value={p.E} min={0} max={20} step={0.5} digits={1} unit="kV/m" unitSpoken="kilovolts per metre" onChange={set("E")} hint="E is at right angles to both v and B." />
          </div>
          <Toggle label="Show the force" quantity="force" checked={layers.force} onChange={(on) => store.getState().setLayer("force", on)} />
          <p className="text-micro text-faint">Time is slowed about 2.5 million times: one turn really takes about a microsecond.</p>
        </>
      }
      readouts={
        <>
          <Readout symbol="r" label="Radius" get={() => radius(live.p) * 100} unit="cm" digits={2} accent="accent" />
          <Readout symbol="T" label="Period" get={() => period(live.p) * 1e6} unit="µs" digits={3} />
          <Readout symbol="p" label="Pitch" get={() => pitch(live.p) * 100} unit="cm" digits={2} />
          <Readout symbol="|v|" label="Speed now" get={() => Math.hypot(...live.s.vel) / 1e5} unit="×10⁵ m/s" digits={3} accent="second" />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 md:col-span-6">
            <FormulaCard
              name="Radius in a magnetic field"
              tex="qvB = \dfrac{mv^2}{r} \;\Rightarrow\; r = \dfrac{mv_\perp}{qB}, \quad T = \dfrac{2\pi m}{qB}"
              live={`r = ${r.toFixed(2)}\\,\\text{cm},\\; T = ${(period(pp) * 1e6).toFixed(3)}\\,\\mu\\text{s}`}
              note="The force is always sideways, so it never changes the speed. Doubling v doubles r, but the period stays the same."
            />
          </div>
          <div className="col-span-12 md:col-span-6">
            <FormulaCard
              name="Velocity selector"
              tex="qE = qvB \;\Rightarrow\; v = \dfrac{E}{B}"
              live={p.E > 0 ? `v = \\dfrac{${(p.E * 1000).toFixed(0)}}{${p.B}} = ${vSel.toFixed(2)} \\times 10^5\\,\\text{m/s}` : "\\text{Add an electric field to try it.}"}
              note="Set θ = 90° and E so that E/B equals the speed: the two forces cancel and the particle goes straight."
            />
          </div>
        </div>
      }
    />
  );
}
