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
import { firstMinimum, fringeWidth, intensity, type SlitParams } from "./model";
import { createYoungLive, type YoungLive } from "./Scene";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

type P = SlitParams & { cover: boolean };
export const useYoungLab = createSimStore({ lambda: 550, d: 0.5, D: 1, a: 0.05, cover: false } as P, {});

function tick(live: YoungLive, p: P, dt: number) {
  Object.assign(live.p, { lambda: p.lambda, d: p.d, D: p.D, a: p.a });
  live.slits = p.cover ? "one" : "two";
  live.phase += dt * 1.2;
}

export function YoungLab() {
  const store = useYoungLab;
  const p = store((s) => s.params);
  const [live] = useState(() => createYoungLive(p));
  const el = useRef<HTMLDivElement>(null);
  useSimLoop(store, (_t, dt, pp) => tick(live, pp, dt), { el });
  const set = (k: keyof SlitParams) => (v: number) => store.getState().setParam(k, v);
  const b = fringeWidth(p);

  return (
    <LabFrame
      ref={el}
      title="Young's double slit"
      store={store as unknown as SimStore<Params, string>}
      scene={<Scene mode="slits" live={live} />}
      controls={
        <>
          <div className="grid gap-6">
            <Slider label="Wavelength" symbol="\lambda" value={p.lambda} min={400} max={700} step={5} digits={0} unit="nm" unitSpoken="nanometres" onChange={set("lambda")} />
            <Slider label="Slit separation" symbol="d" value={p.d} min={0.1} max={1} step={0.01} digits={2} unit="mm" unitSpoken="millimetres" onChange={set("d")} />
            <Slider label="Screen distance" symbol="D" value={p.D} min={0.5} max={2} step={0.05} digits={2} unit="m" unitSpoken="metres" onChange={set("D")} />
            <Slider label="Slit width" symbol="a" value={p.a} min={0.02} max={0.2} step={0.005} digits={3} unit="mm" unitSpoken="millimetres" onChange={set("a")} />
          </div>
          <Toggle label="Cover one slit" checked={p.cover} onChange={(on) => store.getState().setParam("cover", on)} />
        </>
      }
      readouts={
        <>
          <Readout symbol="\beta" label="Fringe width" get={() => fringeWidth(live.p)} unit="mm" digits={3} accent="accent" />
          <Readout symbol="\lambda D/a" label="Edge of the central band" get={() => firstMinimum(live.p)} unit="mm" digits={2} />
          <Readout symbol="2d/a" label="Fringes inside it" get={() => (2 * live.p.d) / live.p.a} digits={0} />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 md:col-span-5">
            <FormulaCard
              name="Fringe width"
              tex="\beta = \dfrac{\lambda D}{d}"
              live={`\\beta = \\dfrac{${p.lambda}\\times10^{-9} \\times ${p.D}}{${p.d}\\times10^{-3}} = ${b.toFixed(2)}\\,\\text{mm}`}
              note="Bright where the path difference is a whole number of wavelengths, dark where it is a half-number. Cover a slit and the fringes vanish, leaving one slit's diffraction band."
            />
          </div>
          <div className="col-span-12 md:col-span-7">
            <LiveGraph
              ariaLabel="Intensity across the screen: equally spaced fringes under the broad single-slit envelope."
              curves={[
                { label: p.cover ? "one slit" : "two slits", quantity: "force", f: (y) => intensity(p, y, p.cover ? "one" : "two"), samples: 800 },
                { label: "envelope (×4)", quantity: "neutral", dashed: true, f: (y) => 4 * intensity(p, y, "one") },
              ]}
              x={{ label: "Position on the screen", unit: "mm", domain: [-8, 8] }}
              y={{ label: "Intensity", unit: "one slit = 1", domain: [0, 4.2] }}
              height={220}
              redrawKey={JSON.stringify(p)}
            />
          </div>
        </div>
      }
    />
  );
}
