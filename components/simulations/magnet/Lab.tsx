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
import { MU_R, appliedField, fieldAt, type SampleKind } from "./model";
import { EARTH_FIELD, createMagnetLive, type MagnetLive } from "./Scene";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

type P = { angle: number; earth: boolean; sample: SampleKind };
export const useMagnetLab = createSimStore({ angle: 0, earth: false, sample: "ferro" } as P, {});

const SAMPLES: { id: SampleKind; label: string }[] = [
  { id: "none", label: "None" },
  { id: "dia", label: "Diamagnetic" },
  { id: "para", label: "Paramagnetic" },
  { id: "ferro", label: "Ferromagnetic" },
];

function sync(live: MagnetLive, p: P) {
  live.env.magnet.angle = (p.angle * Math.PI) / 180;
  live.env.earth = p.earth ? EARTH_FIELD : 0;
  live.env.sample.kind = p.sample;
}

const mag = (v: [number, number]) => Math.hypot(v[0], v[1]);

export function MagnetLab() {
  const store = useMagnetLab;
  const p = store((s) => s.params);
  const [live] = useState(createMagnetLive);
  const el = useRef<HTMLDivElement>(null);
  useSimLoop(store, (_t, _dt, pp) => sync(live, pp), { el });

  const mu = MU_R[p.sample];
  const ratio = (3 * mu) / (mu + 2);
  const applied = () => mag(appliedField(live.env, live.env.sample.x, live.env.sample.z, [0, 0]));

  return (
    <LabFrame
      ref={el}
      title="Compasses round a magnet"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene mode="magnet" live={live} />}
      controls={
        <>
          <Slider label="Turn the magnet" symbol="\phi" value={p.angle} min={0} max={360} step={5} digits={0} unit="°" unitSpoken="degrees" onChange={(v) => store.getState().setParam("angle", v)} />
          <Choice label="Sample beside the magnet" value={p.sample} options={SAMPLES} onChange={(k) => store.getState().setParam("sample", k)} />
          <Toggle label="Add the Earth's field" quantity="field" checked={p.earth} onChange={(on) => store.getState().setParam("earth", on)} />
          <p className="text-micro text-faint">
            Dia- and paramagnetic effects are exaggerated about 10⁵ times so you can see them. Field strengths are in simulation units (μ₀/4π = 1).
          </p>
        </>
      }
      readouts={
        <>
          <Readout symbol="B_0" label="Field at the sample" get={applied} digits={3} />
          <Readout symbol="B_{\text{in}}" label="Inside the sample" get={() => (live.env.sample.kind === "none" ? applied() : mag(fieldAt(live.env, live.env.sample.x, live.env.sample.z, [0, 0])))} digits={3} accent="accent" />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 md:col-span-6">
            <FormulaCard
              name="Field of a bar magnet, far away"
              tex="B_{\text{axis}} = \dfrac{\mu_0}{4\pi}\dfrac{2m}{r^3}, \qquad B_{\text{equator}} = \dfrac{\mu_0}{4\pi}\dfrac{m}{r^3}"
              note="Turn on the Earth's field: where the two cancel the needles wander. These are the neutral points."
            />
          </div>
          <div className="col-span-12 md:col-span-6">
            <FormulaCard
              name="A sphere of material in a field"
              tex="B_{\text{in}} = \dfrac{3\mu_r}{\mu_r + 2}\,B_0"
              live={p.sample === "none" ? "\\text{Choose a sample.}" : `\\mu_r = ${mu},\\quad B_{\\text{in}} = ${ratio.toFixed(2)}\\,B_0`}
              note="Iron (μr in the thousands) gathers the field lines into itself; a diamagnet (μr < 1) pushes them aside."
            />
          </div>
        </div>
      }
    />
  );
}
