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
import { depletionWidth, diodeCurrent, rectify, type Rectifier } from "./model";
import { createDiodeLive, stepCarriers, type DiodeLive } from "./Scene";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

type View = "junction" | "rectifier";
type P = { V: number; view: View; kind: Rectifier };
export const useDiodeLab = createSimStore({ V: 0, view: "junction", kind: "half" } as P, {});

function tick(live: DiodeLive, p: P, dt: number) {
  live.V = p.V;
  live.kind = p.kind;
  live.phase += dt * 0.4;
  stepCarriers(live, dt);
}

export function DiodeLab() {
  const store = useDiodeLab;
  const p = store((s) => s.params);
  const [live] = useState(createDiodeLive);
  const el = useRef<HTMLDivElement>(null);
  useSimLoop(store, (_t, dt, pp) => tick(live, pp, dt), { el });
  const I = diodeCurrent(p.V);

  return (
    <LabFrame
      ref={el}
      title="A p–n junction"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene mode={p.view} kind={p.kind} live={live} />}
      controls={
        <>
          <Choice label="Show" value={p.view} options={[{ id: "junction", label: "The junction" }, { id: "rectifier", label: "A rectifier" }]} onChange={(v) => store.getState().setParam("view", v)} />
          {p.view === "junction" ? (
            <Slider label="Battery voltage" symbol="V" value={p.V} min={-5} max={0.8} step={0.01} digits={2} unit="V" unitSpoken="volts" onChange={(v) => store.getState().setParam("V", v)} hint="Positive: p side to + (forward bias)." />
          ) : (
            <Choice label="Rectifier" value={p.kind} options={[{ id: "half", label: "Half-wave (one diode)" }, { id: "full", label: "Full-wave (bridge)" }]} onChange={(k) => store.getState().setParam("kind", k)} />
          )}
        </>
      }
      readouts={
        <>
          <Readout symbol="I" label="Current" get={() => diodeCurrent(live.V) * 1000} unit="mA" digits={3} accent="accent" />
          <Readout symbol="W" label="Depletion layer" get={() => depletionWidth(live.V)} unit="µm" digits={2} accent="second" />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 md:col-span-5">
            <FormulaCard
              name="The diode equation"
              tex="I = I_s\left(e^{V/V_T} - 1\right), \quad V_T = \dfrac{kT}{e} \approx 26\,\text{mV}"
              live={`I = ${(I * 1000).toPrecision(3)}\\,\\text{mA at } V = ${p.V.toFixed(2)}\\,\\text{V}`}
              note="Every 60 mV of forward bias multiplies the current about ten times, so the curve looks like a sharp knee near 0.7 V."
            />
          </div>
          <div className="col-span-12 md:col-span-7">
            {p.view === "junction" ? (
              <LiveGraph
                ariaLabel="Current against voltage for a silicon diode: almost nothing in reverse, rising steeply past about 0.7 volts."
                curves={[{ label: "I(V)", quantity: "force", f: (V) => diodeCurrent(V) * 1000, samples: 400 }]}
                marker={() => [live.V, Math.min(diodeCurrent(live.V) * 1000, 60)]}
                x={{ label: "Voltage", unit: "V", domain: [-5, 0.8] }}
                y={{ label: "Current", unit: "mA", domain: [-2, 60] }}
                height={220}
              />
            ) : (
              <LiveGraph
                ariaLabel="Input sine wave and the rectified output over two cycles."
                curves={[
                  { label: "input", quantity: "neutral", dashed: true, f: (t) => 9 * Math.sin(2 * Math.PI * t) },
                  { label: "output", quantity: "force", f: (t) => rectify(p.kind, 9 * Math.sin(2 * Math.PI * t)), samples: 400 },
                ]}
                x={{ label: "Time", unit: "cycles", domain: [0, 2] }}
                y={{ label: "Voltage", unit: "V", domain: [-10, 10] }}
                height={220}
                redrawKey={p.kind}
              />
            )}
          </div>
        </div>
      }
    />
  );
}
