"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { createSimStore, type Params, type SimStore } from "@/lib/sim/store";
import { useSimLoop } from "@/lib/sim/useSimLoop";
import { LabFrame } from "@/components/ui/LabFrame";
import { Slider } from "@/components/ui/Slider";
import { LayerSwitch } from "@/components/ui/LayerSwitch";
import { Readout } from "@/components/ui/LiveNumber";
import { FormulaCard } from "@/components/ui/FormulaCard";
import { LiveGraph } from "@/components/ui/LiveGraph";
import { RichText } from "@/components/ui/Tex";
import { G, analyse, startState, step, type BankParams } from "./model";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

export const useBankLab = createSimStore(
  { v: 15, r: 50, theta: 15, mu: 0.3 } as BankParams,
  { weight: true, normal: true, friction: true, net: true, reaction: false, graph: true },
);

const LAYERS = [
  { key: "weight" as const, label: "Weight mg", quantity: "force" as const },
  { key: "normal" as const, label: "Normal force N", quantity: "force" as const },
  { key: "friction" as const, label: "Friction f", quantity: "force" as const },
  { key: "net" as const, label: "Net force (toward centre)", quantity: "acceleration" as const },
  { key: "reaction" as const, label: "Car's push on the road", quantity: "force" as const, dashed: true },
  { key: "graph" as const, label: "Friction needed vs speed" },
];

const VERDICT = { holds: "Holds its line", "slides-out": "Slides out, up the bank", "slides-in": "Slides in, down the bank" };

/** The car state is plain mutable data read by the scene each frame. */
function restart(s: ReturnType<typeof startState>, p: BankParams) {
  Object.assign(s, startState(p));
}

export function BankLab() {
  const store = useBankLab;
  const p = store((s) => s.params);
  const layers = store((s) => s.layers);
  const [live] = useState(() => startState(store.getState().params));
  const hold = useRef(0);
  const el = useRef<HTMLDivElement>(null);

  useSimLoop(
    store,
    (_t, dt, pp) => {
      // Holding: a circle of radius r. Slipping: constant inward acceleration a_in (model.ts).
      if (live.off) {
        hold.current += dt;
        if (hold.current > 1.2) store.getState().reset();
        return;
      }
      step(pp, live, dt);
    },
    {
      el,
      onReset: (pp) => {
        restart(live, pp);
        hold.current = 0;
      },
    },
  );

  const set = (k: keyof BankParams) => (v: number) => {
    store.getState().setParam(k, v);
    store.getState().reset();
  };
  const a = analyse(p);
  const th = p.theta.toFixed(0);
  const vmaxText = Number.isFinite(a.vmax) ? `${a.vmax.toFixed(1)}\\,\\text{m/s}` : "\\infty";

  return (
    <LabFrame
      ref={el}
      title="Banked curve"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene p={p} live={live} layers={layers} />}
      controls={
        <>
          <div className="grid gap-6">
            <Slider label="Speed" symbol="v" value={p.v} min={2} max={40} step={0.5} digits={1} unit="m/s" unitSpoken="metres per second" onChange={set("v")} hint={`${(p.v * 3.6).toFixed(0)} km/h`} />
            <Slider label="Radius" symbol="r" value={p.r} min={20} max={200} step={5} digits={0} unit="m" unitSpoken="metres" onChange={set("r")} />
            <Slider label="Bank angle" symbol="\theta" value={p.theta} min={0} max={40} step={1} digits={0} unit="°" unitSpoken="degrees" onChange={set("theta")} />
            <Slider label="Friction coefficient" symbol="\mu_s" value={p.mu} min={0} max={1} step={0.05} digits={2} onChange={set("mu")} hint="Dry tarmac about 0.7; wet 0.4; ice 0.1." />
          </div>
          <p className="flex items-baseline justify-between gap-4 border-t border-fg pt-3">
            <span className="label-caps text-muted">Result</span>
            <span className={`text-right font-serif text-h5 ${a.verdict === "holds" ? "" : "text-accent-text"}`}>{VERDICT[a.verdict]}</span>
          </p>
          <LayerSwitch items={LAYERS} value={layers} onChange={(k, on) => store.getState().setLayer(k, on)} />
        </>
      }
      readouts={
        <>
          <Readout symbol="v_0" label="No friction needed" get={() => analyse(store.getState().params).v0} unit="m/s" digits={1} />
          <Readout symbol="v_{\max}" label="Fastest safe" get={() => Math.min(999, analyse(store.getState().params).vmax)} unit="m/s" digits={1} />
          <Readout symbol="f/N" label="Friction needed" get={() => analyse(store.getState().params).f / analyse(store.getState().params).n} digits={2} accent="accent" />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 grid content-start gap-2 md:col-span-6">
            <FormulaCard
              name="Speed needing no friction"
              tex="v_0 = \sqrt{r g \tan\theta}"
              live={`v_0 = \\sqrt{${p.r.toFixed(0)} \\times 9.8 \\times \\tan ${th}^\\circ} = ${a.v0.toFixed(1)}\\,\\text{m/s}`}
            />
            <FormulaCard
              name="Fastest safe speed"
              tex="v_{\max} = \sqrt{\dfrac{r g\,(\mu_s + \tan\theta)}{1 - \mu_s\tan\theta}}"
              live={`v_{\\max} = ${vmaxText}`}
              note="Above $v_{\max}$ even the most friction the road can give is not enough to turn the car."
            />
          </div>
          <div className="col-span-12 md:col-span-6">
            {layers.graph && (
              <LiveGraph
                ariaLabel="The friction needed, as a fraction of the normal force, against speed. The car holds while the curve stays between minus mu and plus mu."
                curves={[
                  { label: "f/N needed", quantity: "force", f: (v) => { const r = analyse({ ...p, v }); return r.f / r.n; } },
                  { label: "+μ limit", quantity: "neutral", dashed: true, f: () => p.mu },
                  { label: "−μ limit", quantity: "neutral", dashed: true, f: () => -p.mu },
                ]}
                marker={() => [p.v, a.f / a.n]}
                x={{ label: "Speed", unit: "m/s", domain: [0, 40] }}
                y={{ label: "Friction needed f/N", domain: [-1, 1.5] }}
                height={220}
                redrawKey={`${p.v}-${p.r}-${p.theta}-${p.mu}`}
              />
            )}
            <p className="mt-2 text-micro text-faint">
              <RichText>{`Per kilogram of car: $N = g\\cos\\theta + (v^2/r)\\sin\\theta = ${a.n.toFixed(2)}$ N, against a weight of $${G}$ N.`}</RichText>
            </p>
          </div>
        </div>
      }
    />
  );
}
