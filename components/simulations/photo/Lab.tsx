"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { createSimStore, type Params, type SimStore } from "@/lib/sim/store";
import { useSimLoop } from "@/lib/sim/useSimLoop";
import { LabFrame } from "@/components/ui/LabFrame";
import { Slider } from "@/components/ui/Slider";
import { Choice } from "@/components/ui/Choice";
import { Readout } from "@/components/ui/LiveNumber";
import { FormulaCard } from "@/components/ui/FormulaCard";
import { LiveGraph } from "@/components/ui/LiveGraph";
import { METALS, current, kMax, photonEnergy, stoppingPotential, threshold, type Metal, type PhotoParams } from "./model";
import { createPhotoLive, stepPhoto, type PhotoLive } from "./Scene";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

export const usePhotoLab = createSimStore({ metal: "Na", f: 10, intensity: 60, V: 1 } as PhotoParams, {});

function tick(live: PhotoLive, p: PhotoParams, dt: number) {
  Object.assign(live.p, p);
  stepPhoto(live, dt);
}

export function PhotoLab() {
  const store = usePhotoLab;
  const p = store((s) => s.params);
  const [live] = useState(() => createPhotoLive(p));
  const el = useRef<HTMLDivElement>(null);
  useSimLoop(store, (_t, dt, pp) => tick(live, pp, dt), { el });
  const set = (k: "f" | "intensity" | "V") => (v: number) => store.getState().setParam(k, v);
  const f0 = threshold(p.metal);
  const V0 = stoppingPotential(p);

  return (
    <LabFrame
      ref={el}
      title="A photocell"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene mode="cell" live={live} />}
      controls={
        <>
          <Choice
            label="Metal (work function)"
            value={p.metal}
            columns={3}
            options={(Object.keys(METALS) as Metal[]).map((m) => ({ id: m, label: `${m} · ${METALS[m]} eV` }))}
            onChange={(m) => store.getState().setParam("metal", m)}
          />
          <div className="grid gap-6">
            <Slider label="Frequency" symbol="\nu" value={p.f} min={4} max={15} step={0.05} digits={2} unit="×10¹⁴ Hz" unitSpoken="times ten to the fourteen hertz" onChange={set("f")} hint={`λ = ${(2998 / p.f).toFixed(0)} nm`} />
            <Slider label="Intensity" symbol="I" value={p.intensity} min={0} max={100} step={1} digits={0} unit="%" unitSpoken="percent" onChange={set("intensity")} />
            <Slider label="Collector voltage" symbol="V" value={p.V} min={-5} max={5} step={0.05} digits={2} unit="V" unitSpoken="volts" onChange={set("V")} hint="Negative: a reverse voltage that turns electrons back." />
          </div>
        </>
      }
      readouts={
        <>
          <Readout symbol="h\nu" label="Photon energy" get={() => photonEnergy(store.getState().params.f)} unit="eV" digits={2} />
          <Readout symbol="K_{\max}" label="Fastest electrons" get={() => kMax(store.getState().params)} unit="eV" digits={2} accent="second" />
          <Readout symbol="I" label="Photocurrent" get={() => current(store.getState().params)} unit="µA" digits={1} accent="accent" />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 grid content-start gap-4 md:col-span-5">
            <FormulaCard
              name="Einstein's equation"
              tex="eV_0 = K_{\max} = h\nu - \phi_0"
              live={V0 > 0 ? `V_0 = ${photonEnergy(p.f).toFixed(2)} - ${METALS[p.metal]} = ${V0.toFixed(2)}\\,\\text{V}` : `\\nu < \\nu_0 = ${f0.toFixed(2)}\\times10^{14}\\,\\text{Hz}: \\text{no emission}`}
              note="Plot V₀ against ν for any metal: a straight line of slope h/e = 4.14 × 10⁻¹⁵ V s. Only the intercept changes from metal to metal."
            />
          </div>
          <div className="col-span-12 grid gap-8 md:col-span-7">
            <LiveGraph
              ariaLabel="Photocurrent against collector voltage: flat at saturation for positive voltage, falling to zero at minus the stopping potential."
              curves={[{ label: "I(V)", quantity: "force", f: (V) => current({ ...p, V }), samples: 400 }]}
              marker={() => [live.p.V, current(live.p)]}
              x={{ label: "Collector voltage", unit: "V", domain: [-5, 5] }}
              y={{ label: "Current", unit: "µA", domain: [0, 42] }}
              height={180}
              redrawKey={JSON.stringify(p)}
            />
            <LiveGraph
              ariaLabel="Stopping potential against frequency for the chosen metal: zero up to the threshold, then a straight line of slope h over e."
              curves={[{ label: `V₀(ν), ${p.metal}`, quantity: "velocity", f: (f) => stoppingPotential({ metal: p.metal, f }), samples: 300 }]}
              marker={() => [live.p.f, stoppingPotential(live.p)]}
              x={{ label: "Frequency", unit: "×10¹⁴ Hz", domain: [4, 15] }}
              y={{ label: "Stopping potential", unit: "V", domain: [0, 4.5] }}
              height={180}
              redrawKey={p.metal}
            />
          </div>
        </div>
      }
    />
  );
}
