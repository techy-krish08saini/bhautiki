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
import { capacitance, plateState, type PlateParams } from "./model";
import { createCapLive, type CapLive } from "./Scene";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

type P = PlateParams & { connected: boolean };
export const useCapacitorLab = createSimStore({ A: 100, d: 2, K: 4, slab: 0, V0: 12, connected: true } as P, { energy: true });

function sync(live: CapLive, p: P, energy: boolean) {
  Object.assign(live.p, { A: p.A, d: p.d, K: p.K, slab: p.slab, V0: p.V0 });
  live.connected = p.connected;
  live.energy = energy;
}

/** Remove the battery: the plates keep whatever charge they hold now. */
function disconnect(live: CapLive) {
  live.Qiso = plateState(live.p, true).Q;
}

export function CapacitorLab() {
  const store = useCapacitorLab;
  const p = store((s) => s.params);
  const layers = store((s) => s.layers);
  const [live] = useState(() => createCapLive(p));
  const el = useRef<HTMLDivElement>(null);

  useSimLoop(store, (_t, _dt, pp) => sync(live, pp, store.getState().layers.energy), { el });

  const set = (k: keyof PlateParams) => (v: number) => store.getState().setParam(k, v);
  const st = plateState(p, p.connected, live.Qiso);
  const pF = (x: number) => (x * 1e12).toFixed(1);

  return (
    <LabFrame
      ref={el}
      title="A parallel-plate capacitor"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene mode="plates" live={live} />}
      controls={
        <>
          <div className="grid gap-6">
            <Slider label="Plate area" symbol="A" value={p.A} min={25} max={400} step={5} digits={0} unit="cm²" unitSpoken="square centimetres" onChange={set("A")} />
            <Slider label="Separation" symbol="d" value={p.d} min={1} max={8} step={0.1} digits={1} unit="mm" unitSpoken="millimetres" onChange={set("d")} />
            <Slider label="Slab fills" symbol="t/d" value={p.slab} min={0} max={1} step={0.05} digits={2} onChange={set("slab")} hint="0: air only. 1: the slab fills the gap." />
            <Slider label="Dielectric constant" symbol="K" value={p.K} min={1} max={10} step={0.5} digits={1} onChange={set("K")} />
            <Slider label="Battery" symbol="V_0" value={p.V0} min={1} max={24} step={1} digits={0} unit="V" unitSpoken="volts" onChange={set("V0")} />
          </div>
          <div className="grid">
            <Toggle
              label="Battery connected"
              checked={p.connected}
              onChange={(on) => {
                if (!on) disconnect(live);
                store.getState().setParam("connected", on);
              }}
            />
            <Toggle label="Show the energy in the field" quantity="force" checked={layers.energy} onChange={(on) => store.getState().setLayer("energy", on)} />
          </div>
        </>
      }
      readouts={
        <>
          <Readout symbol="C" label="Capacitance" get={() => capacitance(live.p) * 1e12} unit="pF" digits={1} accent="accent" />
          <Readout symbol="Q" label="Charge" get={() => plateState(live.p, live.connected, live.Qiso).Q * 1e9} unit="nC" digits={3} />
          <Readout symbol="V" label="Voltage" get={() => plateState(live.p, live.connected, live.Qiso).V} unit="V" digits={2} />
          <Readout symbol="E" label="Field in the air" get={() => plateState(live.p, live.connected, live.Qiso).Eair / 1000} unit="kV/m" digits={1} accent="second" />
          <Readout symbol="U" label="Stored energy" get={() => plateState(live.p, live.connected, live.Qiso).U * 1e9} unit="nJ" digits={2} />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 grid content-start gap-4 md:col-span-5">
            <FormulaCard
              name="Capacitance with a slab"
              tex="C = \dfrac{\varepsilon_0 A}{d - t + t/K}, \qquad U = \tfrac12 CV^2"
              live={`C = ${pF(st.C)}\\,\\text{pF};\\quad U = ${(st.U * 1e9).toFixed(2)}\\,\\text{nJ}`}
              note={
                p.connected
                  ? "With the battery connected V stays fixed: anything that raises C pulls more charge on."
                  : "With the battery removed Q is trapped: anything that lowers C raises V, and the energy rises too, from the work you do."
              }
            />
          </div>
          <div className="col-span-12 md:col-span-7">
            <LiveGraph
              ariaLabel="Capacitance against plate separation for the current area and slab. It falls as one over d."
              curves={[{ label: "C(d)", quantity: "force", f: (d) => capacitance({ ...p, d: Math.max(d, 0.2) }) * 1e12 }]}
              marker={() => [live.p.d, capacitance(live.p) * 1e12]}
              x={{ label: "Separation", unit: "mm", domain: [0.5, 8] }}
              y={{ label: "Capacitance", unit: "pF", domain: [0, Math.ceil(capacitance({ ...p, d: 0.5 }) * 1e12 / 50) * 50] }}
              height={220}
              redrawKey={`${p.A}-${p.K}-${p.slab}`}
            />
          </div>
        </div>
      }
    />
  );
}
