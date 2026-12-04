"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { createSimStore, type Params, type SimStore } from "@/lib/sim/store";
import { useSimLoop } from "@/lib/sim/useSimLoop";
import { LabFrame } from "@/components/ui/LabFrame";
import { Slider } from "@/components/ui/Slider";
import { Readout } from "@/components/ui/LiveNumber";
import { FormulaCard } from "@/components/ui/FormulaCard";
import { bandOf, formatLength } from "@/lib/physics/light";
import { bFromE, intensity, photonEnergyEv, speedFromConstants, wavelength } from "./model";
import { createEmLive, type EmLive } from "./Scene";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

type P = { logf: number; E0: number };
export const useEmLab = createSimStore({ logf: 14.74, E0: 100 } as P, {});

function tick(live: EmLive, p: P, dt: number) {
  live.f = 10 ** p.logf;
  live.phase += dt / 1.2; // one wavelength every 1.2 s on screen
}

export function EmLab() {
  const store = useEmLab;
  const p = store((s) => s.params);
  const [live] = useState(() => createEmLive(10 ** p.logf));
  const el = useRef<HTMLDivElement>(null);
  useSimLoop(store, (_t, dt, pp) => tick(live, pp, dt), { el });
  const f = 10 ** p.logf;
  const lam = wavelength(f);

  return (
    <LabFrame
      ref={el}
      title="An electromagnetic wave"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene mode="wave" live={live} />}
      controls={
        <>
          <div className="grid gap-6">
            <Slider label="Frequency (power of ten)" symbol="\log_{10} f" value={p.logf} min={4} max={20} step={0.02} digits={2} onChange={(v) => store.getState().setParam("logf", v)} hint={`f = ${f.toExponential(2)} Hz: ${bandOf(lam)}`} />
            <Slider label="Electric field amplitude" symbol="E_0" value={p.E0} min={1} max={1000} step={1} digits={0} unit="V/m" unitSpoken="volts per metre" onChange={(v) => store.getState().setParam("E0", v)} />
          </div>
          <p className="text-micro text-faint">Every frequency travels at the same speed c. The drawing slows the wave down enormously.</p>
        </>
      }
      readouts={
        <>
          <Readout symbol="B_0" label="Magnetic amplitude" get={() => bFromE(store.getState().params.E0) * 1e6} unit="µT" digits={3} accent="second" />
          <Readout symbol="I" label="Intensity" get={() => intensity(store.getState().params.E0)} unit="W/m²" digits={1} />
          <Readout symbol="hf" label="Photon energy" get={() => photonEnergyEv(10 ** store.getState().params.logf)} unit="eV" digits={3} accent="accent" />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 md:col-span-6">
            <FormulaCard
              name="Wavelength"
              tex="\lambda = \dfrac{c}{f}, \qquad c = \dfrac{1}{\sqrt{\mu_0\varepsilon_0}}"
              live={`\\lambda = \\dfrac{3.00\\times10^8}{${f.toExponential(2).replace("e+", "\\times10^{")}}} = \\text{${formatLength(lam)}}`}
              note={`From the two constants: c = ${speedFromConstants().toExponential(4)} m/s, the measured speed of light.`}
            />
          </div>
          <div className="col-span-12 md:col-span-6">
            <FormulaCard name="The two fields" tex="B_0 = \dfrac{E_0}{c}, \qquad I = \tfrac12 c\varepsilon_0 E_0^2" note="E and B rise and fall together, at right angles to each other and to the direction of travel." />
          </div>
        </div>
      }
    />
  );
}
