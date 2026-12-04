"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { createSimStore, type Params, type SimStore } from "@/lib/sim/store";
import { useSimLoop } from "@/lib/sim/useSimLoop";
import { LabFrame } from "@/components/ui/LabFrame";
import { Slider } from "@/components/ui/Slider";
import { Readout } from "@/components/ui/LiveNumber";
import { FormulaCard } from "@/components/ui/FormulaCard";
import { energy, transition } from "./model";
import { createBohrLive, type BohrLive } from "./Scene";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

type P = { nu: number; nl: number };
export const useBohrLab = createSimStore({ nu: 3, nl: 2 } as P, {});

function tick(live: BohrLive, p: P, dt: number) {
  live.nu = p.nu;
  live.nl = p.nl;
  live.series = 0;
  live.t += dt;
}

export function BohrLab() {
  const store = useBohrLab;
  const p = store((s) => s.params);
  const [live] = useState(createBohrLive);
  const el = useRef<HTMLDivElement>(null);
  useSimLoop(store, (_t, dt, pp) => tick(live, pp, dt), { el });
  const tr = transition(p.nu, p.nl);
  const setUpper = (v: number) => {
    store.getState().setParam("nu", v);
    if (store.getState().params.nl >= v) store.getState().setParam("nl", v - 1);
  };
  const setLower = (v: number) => {
    store.getState().setParam("nl", v);
    if (store.getState().params.nu <= v) store.getState().setParam("nu", v + 1);
  };

  return (
    <LabFrame
      ref={el}
      title="The hydrogen atom's energy ladder"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene mode="both" live={live} levels={{ nu: p.nu, nl: p.nl, series: 0 }} />}
      controls={
        <>
          <div className="grid gap-6">
            <Slider label="Start on level" symbol="n_2" value={p.nu} min={2} max={7} step={1} digits={0} onChange={setUpper} />
            <Slider label="Fall to level" symbol="n_1" value={p.nl} min={1} max={6} step={1} digits={0} onChange={setLower} hint="1: Lyman (UV) · 2: Balmer (visible) · 3: Paschen (IR)" />
          </div>
        </>
      }
      readouts={
        <>
          <Readout symbol="E_{n_2}" label="Upper level" get={() => energy(store.getState().params.nu)} unit="eV" digits={3} />
          <Readout symbol="E_{n_1}" label="Lower level" get={() => energy(store.getState().params.nl)} unit="eV" digits={3} />
          <Readout symbol="h\nu" label="Photon energy" get={() => transition(store.getState().params.nu, store.getState().params.nl).dE} unit="eV" digits={3} accent="accent" />
          <Readout symbol="\lambda" label="Wavelength" get={() => transition(store.getState().params.nu, store.getState().params.nl).lambda} unit="nm" digits={1} accent="second" />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 md:col-span-6">
            <FormulaCard
              name="One photon per jump"
              tex="h\nu = E_{n_2} - E_{n_1} = 13.6\left(\dfrac{1}{n_1^2} - \dfrac{1}{n_2^2}\right)\text{eV}"
              live={`h\\nu = ${energy(p.nu).toFixed(2)} - (${energy(p.nl).toFixed(2)}) = ${tr.dE.toFixed(2)}\\,\\text{eV}`}
            />
          </div>
          <div className="col-span-12 md:col-span-6">
            <FormulaCard
              name="Its wavelength"
              tex="\lambda = \dfrac{hc}{h\nu} = \dfrac{1240\,\text{eV nm}}{h\nu}"
              live={`\\lambda = ${tr.lambda.toFixed(1)}\\,\\text{nm}:\\ \\text{${tr.series} series, ${tr.band}}`}
              note="All jumps ending on the same level belong to one series. Only the Balmer series falls (mostly) in visible light."
            />
          </div>
        </div>
      }
    />
  );
}
