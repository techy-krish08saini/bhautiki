"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { createSimStore, type Params, type SimStore } from "@/lib/sim/store";
import { useSimLoop } from "@/lib/sim/useSimLoop";
import { LabFrame } from "@/components/ui/LabFrame";
import { Choice } from "@/components/ui/Choice";
import { Readout } from "@/components/ui/LiveNumber";
import { FormulaCard } from "@/components/ui/FormulaCard";
import { NUCLIDES, bindingEnergy, massDefect, nuclide, perNucleon, qValue } from "./model";
import type { NucleusLive } from "./Scene";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

type View = "curve" | "fission" | "fusion";
type P = { view: View; sel: string };
export const useNucleusLab = createSimStore({ view: "curve", sel: "Fe56" } as P, {});

/** Each reaction plays over 4 s and repeats. */
function tick(live: NucleusLive, t: number) {
  live.prog = Math.min(1, (t % 5) / 4);
}

export function NucleusLab() {
  const store = useNucleusLab;
  const p = store((s) => s.params);
  const [live] = useState<NucleusLive>(() => ({ prog: 0 }));
  const el = useRef<HTMLDivElement>(null);
  useSimLoop(store, (t) => tick(live, t), { el });
  const nu = nuclide(p.sel);
  const get = (f: () => number) => () => f();

  return (
    <LabFrame
      ref={el}
      title="Binding energy"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene mode={p.view === "curve" ? "curve" : "react"} reaction={p.view === "fusion" ? "fusion" : "fission"} sel={p.sel} live={live} />}
      controls={
        <>
          <Choice
            label="Show"
            value={p.view}
            columns={3}
            options={[{ id: "curve", label: "The curve" }, { id: "fission", label: "Fission" }, { id: "fusion", label: "Fusion" }]}
            onChange={(v) => {
              store.getState().setParam("view", v);
              store.getState().reset();
            }}
          />
          <Choice label="Nucleus" value={p.sel} columns={4} options={NUCLIDES.map((n) => ({ id: n.key, label: n.name.replace(/ \(.*\)/, "") }))} onChange={(k) => store.getState().setParam("sel", k)} />
        </>
      }
      readouts={
        <>
          <Readout symbol="Z" label="Protons" get={get(() => nu.Z)} digits={0} />
          <Readout symbol="N" label="Neutrons" get={get(() => nu.A - nu.Z)} digits={0} />
          <Readout symbol="\Delta m" label="Mass defect" get={get(() => massDefect(nu))} unit="u" digits={5} />
          <Readout symbol="B" label="Binding energy" get={get(() => bindingEnergy(nu))} unit="MeV" digits={1} accent="accent" />
          <Readout symbol="B/A" label="Per nucleon" get={get(() => perNucleon(nu))} unit="MeV" digits={3} accent="second" />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 md:col-span-6">
            <FormulaCard
              name="Mass defect and binding energy"
              tex="\Delta m = Z m_{\text{H}} + (A - Z) m_n - M, \qquad B = \Delta m\, c^2"
              live={`B = ${massDefect(nu).toFixed(5)}\\,\\text{u} \\times 931.5\\,\\tfrac{\\text{MeV}}{\\text{u}} = ${bindingEnergy(nu).toFixed(1)}\\,\\text{MeV}`}
            />
          </div>
          <div className="col-span-12 md:col-span-6">
            <FormulaCard
              name="Energy released"
              tex="Q = (m_{\text{before}} - m_{\text{after}})\,c^2"
              live={`\\text{fission: } Q = ${qValue("fission").toFixed(0)}\\,\\text{MeV};\\quad \\text{fusion: } Q = ${qValue("fusion").toFixed(1)}\\,\\text{MeV}`}
              note="Per nucleon, fusion releases more: 17.6 MeV shared by 5 nucleons against about 175 MeV shared by 236. Both move towards the peak of the curve."
            />
          </div>
        </div>
      }
    />
  );
}
