"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { createSimStore, type Params, type SimStore } from "@/lib/sim/store";
import { useSimLoop } from "@/lib/sim/useSimLoop";
import { LabFrame } from "@/components/ui/LabFrame";
import { Slider } from "@/components/ui/Slider";
import { FormulaCard } from "@/components/ui/FormulaCard";
import { RichText } from "@/components/ui/Tex";
import { TARGETS, echoTime, measure, type TargetId } from "./model";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[2/1] w-full border border-plate-rule bg-plate/55" />,
});

type P = { target: TargetId; decimals: number };
export const useMeasureLab = createSimStore({ target: "moon", decimals: 2 } as P, {});

/** The pulse clock is plain mutable data read by the scene each frame. */
function setPulse(p: { t: number }, t: number) {
  p.t = t;
}

export function MeasureLab() {
  const store = useMeasureLab;
  const p = store((s) => s.params);
  const [pulse] = useState(() => ({ t: 0 }));
  const el = useRef<HTMLDivElement>(null);

  useSimLoop(
    store,
    (t, _dt, pp) => {
      // The pulse travels at c; after the echo returns, wait a moment and fire again.
      const cycle = echoTime(TARGETS[pp.target].d) + 1.5;
      setPulse(pulse, t % cycle);
    },
    { el, onReset: () => setPulse(pulse, 0) },
  );

  const set = <K extends keyof P>(k: K) => (v: P[K]) => {
    store.getState().setParam(k, v);
    store.getState().reset();
  };
  const m = measure(p.target, p.decimals);
  const exp = Math.floor(Math.log10(m.d));
  const mant = (Number(m.quoted) / 10 ** exp).toFixed(Math.max(0, m.n - 1));

  return (
    <LabFrame
      ref={el}
      title="Timing an echo"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene target={p.target} pulse={pulse} decimals={p.decimals} className="aspect-[2/1] w-full" />}
      controls={
        <>
          <fieldset className="grid gap-2">
            <legend className="label-caps mb-1 text-faint">Target</legend>
            <div role="radiogroup" className="grid grid-cols-2 gap-px border border-rule bg-rule">
              {(Object.keys(TARGETS) as TargetId[]).map((id) => (
                <button key={id} type="button" role="radio" aria-checked={p.target === id} onClick={() => set("target")(id)} className={`h-10 px-3 text-left text-small transition-colors ${p.target === id ? "bg-fg text-bg" : "bg-bg text-muted hover:text-fg"}`}>
                  {TARGETS[id].name}
                </button>
              ))}
            </div>
          </fieldset>
          <Slider label="Clock reads to" value={p.decimals} min={0} max={4} step={1} digits={0} unit="decimal places" onChange={(v) => set("decimals")(v)} hint={`Smallest step: ${(10 ** -p.decimals).toString()} s`} />
          <dl className="grid">
            {[
              ["Echo time (true)", `${m.tTrue.toFixed(6)} s`],
              ["Clock reading", `${m.reading.text} s`],
              ["Significant figures", String(m.n)],
              ["Distance, d = ct/2", `${(m.d / 1000).toLocaleString("en-IN", { maximumFractionDigits: 0 })} km`],
            ].map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-4 border-t border-rule py-2">
                <dt className="label-caps text-faint">{k}</dt>
                <dd className="num text-small">{v}</dd>
              </div>
            ))}
          </dl>
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 md:col-span-6">
            <FormulaCard
              name="Distance from an echo"
              tex="d = \dfrac{c\,t}{2}"
              live={`d = \\dfrac{2.998\\times10^8 \\times ${m.reading.text}}{2} \\approx ${mant}\\times10^{${exp}}\\,\\text{m}`}
              note={`The clock reading has ${m.n} significant figure${m.n === 1 ? "" : "s"}, so the distance is quoted to ${m.n}.`}
            />
          </div>
          <div className="col-span-12 grid content-start gap-4 border-t border-fg pt-6 md:col-span-6">
            <span className="label-caps text-muted">How precise is it?</span>
            <p className="max-w-[52ch] text-small text-muted">
              <RichText>{`A clock that reads to ${p.decimals} decimal place${p.decimals === 1 ? "" : "s"} cannot tell times closer than $${(10 ** -p.decimals).toString()}$ s apart. Light covers that in $${((2.998e8 * 10 ** -p.decimals) / 1000).toLocaleString("en-IN", { maximumFractionDigits: 1 })}$ km, so the distance is uncertain by about $\\pm${(m.uncertainty / 1000).toLocaleString("en-IN", { maximumFractionDigits: 1 })}$ km.`}</RichText>
            </p>
          </div>
        </div>
      }
    />
  );
}
