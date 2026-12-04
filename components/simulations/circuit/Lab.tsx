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
import { balancedS, solveCircuit, type CircuitKind, type CircuitParams } from "./model";
import { createCircuitLive, type CircuitLive } from "./Scene";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

type P = CircuitParams & { kind: CircuitKind };
export const useCircuitLab = createSimStore({ kind: "parallel", eps: 6, r: 1, R1: 5, R2: 10, R3: 15, R4: 20 } as P, {});

const KINDS: { id: CircuitKind; label: string }[] = [
  { id: "single", label: "Cell and resistor" },
  { id: "parallel", label: "Series and parallel" },
  { id: "bridge", label: "Wheatstone bridge" },
];

function sync(live: CircuitLive, p: P) {
  Object.assign(live.p, { eps: p.eps, r: p.r, R1: p.R1, R2: p.R2, R3: p.R3, R4: p.R4 });
}

export function CircuitLab() {
  const store = useCircuitLab;
  const p = store((s) => s.params);
  const [live] = useState(() => createCircuitLive(p));
  const el = useRef<HTMLDivElement>(null);
  useSimLoop(store, (_t, _dt, pp) => sync(live, pp), { el });

  const set = (k: keyof CircuitParams) => (v: number) => store.getState().setParam(k, v);
  const s = solveCircuit(p.kind, p);
  const names = p.kind === "bridge" ? { R1: "P", R2: "Q", R3: "R", R4: "S" } : { R1: "R_1", R2: "R_2", R3: "R_3", R4: "R_4" };
  const used: (keyof CircuitParams)[] = p.kind === "single" ? ["R1"] : p.kind === "parallel" ? ["R1", "R2", "R3"] : ["R1", "R2", "R3", "R4"];
  const f2 = (x: number) => x.toFixed(3);
  const get = (id: string) => () => solveCircuit(store.getState().params.kind, live.p).I[id] ?? 0;

  const check =
    p.kind === "single"
      ? { name: "One loop", tex: "\\varepsilon = I(R + r)", live: `${p.eps.toFixed(1)} = ${f2(s.Icell)} \\times (${p.R1} + ${p.r})` }
      : p.kind === "parallel"
        ? { name: "Junction rule", tex: "I_1 = I_2 + I_3", live: `${f2(s.I.R1)} = ${f2(s.I.R2)} + ${f2(s.I.R3)}\\;\\text{A}` }
        : {
            name: "Balance condition",
            tex: "\\dfrac{P}{Q} = \\dfrac{R}{S} \\;\\Rightarrow\\; I_G = 0",
            live: `\\tfrac{P}{Q} = ${(p.R1 / p.R2).toFixed(3)},\\;\\tfrac{R}{S} = ${(p.R3 / p.R4).toFixed(3)};\\; S_{\\text{bal}} = ${balancedS(p).toFixed(1)}\\,\\Omega`,
          };

  return (
    <LabFrame
      ref={el}
      title="A circuit board"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene mode={p.kind} live={live} />}
      controls={
        <>
          <Choice label="Circuit" value={p.kind} options={KINDS} columns={3} onChange={(k) => store.getState().setParam("kind", k)} />
          <div className="grid gap-6">
            <Slider label="Cell emf" symbol="\varepsilon" value={p.eps} min={1} max={12} step={0.5} digits={1} unit="V" unitSpoken="volts" onChange={set("eps")} />
            <Slider label="Internal resistance" symbol="r" value={p.r} min={0} max={5} step={0.1} digits={1} unit="Ω" unitSpoken="ohms" onChange={set("r")} />
            {used.map((k) => (
              <Slider key={k} label={p.kind === "bridge" && k === "R4" ? "Unknown S" : "Resistor"} symbol={names[k as "R1"]} value={p[k] as number} min={1} max={60} step={0.5} digits={1} unit="Ω" unitSpoken="ohms" onChange={set(k)} />
            ))}
          </div>
        </>
      }
      readouts={
        <>
          <Readout symbol="I" label="From the cell" get={get("cell")} unit="A" digits={3} accent="accent" />
          <Readout symbol="V" label="Terminal voltage" get={() => solveCircuit(store.getState().params.kind, live.p).terminal} unit="V" digits={2} />
          {p.kind === "parallel" && (
            <>
              <Readout symbol="I_2" label="Through R₂" get={get("R2")} unit="A" digits={3} accent="second" />
              <Readout symbol="I_3" label="Through R₃" get={get("R3")} unit="A" digits={3} accent="second" />
            </>
          )}
          {p.kind === "bridge" && <Readout symbol="I_G" label="Galvanometer" get={() => get("G")() * 1000} unit="mA" digits={2} accent="second" />}
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 grid content-start gap-4 md:col-span-5">
            <FormulaCard name={check.name} tex={check.tex} live={check.live} note="Every current here comes from Kirchhoff's two rules applied to the whole circuit, then checked against them." />
          </div>
          <div className="col-span-12 md:col-span-7">
            <LiveGraph
              ariaLabel="Terminal voltage of the cell against the current it gives. A straight line falling from the emf, with slope minus r."
              curves={[{ label: "V = ε − Ir", quantity: "force", f: (I) => p.eps - I * p.r }]}
              marker={() => {
                const x = solveCircuit(store.getState().params.kind, live.p);
                return [x.Icell, x.terminal];
              }}
              x={{ label: "Current from the cell", unit: "A", domain: [0, Math.max(0.5, Math.ceil(s.Icell * 2.2 * 10) / 10)] }}
              y={{ label: "Terminal voltage", unit: "V", domain: [0, Math.ceil(p.eps + 0.5)] }}
              height={220}
              redrawKey={`${p.eps}-${p.r}`}
            />
          </div>
        </div>
      }
    />
  );
}
