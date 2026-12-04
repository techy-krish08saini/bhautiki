"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { createSimStore, type Params, type SimStore } from "@/lib/sim/store";
import { useSimLoop } from "@/lib/sim/useSimLoop";
import { Series } from "@/lib/sim/series";
import { LabFrame } from "@/components/ui/LabFrame";
import { Slider } from "@/components/ui/Slider";
import { LayerSwitch } from "@/components/ui/LayerSwitch";
import { Readout } from "@/components/ui/LiveNumber";
import { FormulaCard } from "@/components/ui/FormulaCard";
import { LiveGraph } from "@/components/ui/LiveGraph";
import { RE, SECTORS, initialState, periodCircular, radius, speed, stepOrbit, vCircular, vEscape, type OrbitParams } from "./model";
import { useOrbitShape } from "./shape";

const OrbitScene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

export const useOrbitLab = createSimStore(
  { r0: 2, phi: 0, v0: 6.4, alpha: 0 } as OrbitParams,
  { velocity: true, force: true, path: true, sectors: true, graph: true },
);

const LAYERS = [
  { key: "velocity" as const, label: "Velocity", quantity: "velocity" as const },
  { key: "force" as const, label: "Pull of gravity, g", quantity: "force" as const },
  { key: "path" as const, label: "Predicted path" },
  { key: "sectors" as const, label: "Equal-time slices (Kepler II)" },
  { key: "graph" as const, label: "Speed–time graph" },
];

/** Every orbit plays in about 8 s of real time, whatever its size. */
const warpFor = (p: OrbitParams) => periodCircular(p.r0 * RE) / 8;
const HOLD = 1.5; // s of real time to show a crash or escape before relaunching

const KIND_TEXT = {
  falls: "Falls back to Earth",
  circle: "Circular orbit",
  ellipse: "Elliptical orbit",
  escape: "Escapes, never returns",
} as const;

/** v₀ against the two speeds that matter at this height. */
function SpeedGauge({ v0, vc, ve }: { v0: number; vc: number; ve: number }) {
  const max = ve * 1.25;
  const at = (v: number) => `${Math.min(100, (v / max) * 100)}%`;
  return (
    <div className="grid gap-2" aria-label={`Launch speed ${v0.toFixed(2)} km/s. Circular speed ${vc.toFixed(2)}, escape speed ${ve.toFixed(2)} km/s.`}>
      <span className="label-caps text-faint">Launch speed at this height</span>
      <div className="relative h-8">
        <div className="absolute inset-x-0 top-4 h-px bg-rule-strong" />
        <div className="absolute top-4 left-0 h-px bg-fg" style={{ width: at(v0) }} />
        <div className="absolute top-[11px] h-[11px] w-px bg-fg" style={{ left: at(v0) }} />
        {[
          { v: vc, l: "v_c" },
          { v: ve, l: "v_e" },
        ].map((m) => (
          <div key={m.l} className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: at(m.v) }}>
            <span className="num text-[10px] text-muted">{m.l === "v_c" ? "circle" : "escape"}</span>
            <span className="mt-0.5 h-3 w-px bg-accent" />
          </div>
        ))}
      </div>
      <div className="num flex justify-between text-micro text-faint">
        <span>v_c {vc.toFixed(2)}</span>
        <span>v_e {ve.toFixed(2)} km/s</span>
      </div>
    </div>
  );
}

export function OrbitLab() {
  const store = useOrbitLab;
  const p = store((s) => s.params);
  const layers = store((s) => s.layers);
  const [live] = useState(() => initialState(store.getState().params));
  const [vs] = useState(() => new Series(600));
  const hold = useRef(0);
  const el = useRef<HTMLDivElement>(null);
  const shape = useOrbitShape(p);

  useSimLoop(
    store,
    (_t, dt, pp) => {
      // a = −GM r̂ / r², velocity Verlet, time sped up so one orbit ≈ 8 s
      if (live.crashed || live.escaped) {
        hold.current += dt;
        if (hold.current > HOLD) store.getState().reset();
        return;
      }
      stepOrbit(live, dt * warpFor(pp));
      vs.push(live.t / 3600, speed(live) / 1000);
    },
    {
      el,
      onReset: (pp) => {
        Object.assign(live, initialState(pp));
        hold.current = 0;
        vs.clear();
      },
    },
  );

  const set = (key: keyof OrbitParams) => (v: number) => {
    store.getState().setParam(key, v);
    store.getState().reset();
  };
  const startDrag = () => store.getState().setPlaying(false);

  const r = p.r0 * RE;
  const vc = vCircular(r) / 1000;
  const ve = vEscape(r) / 1000;
  const { el: orbit } = shape;
  const areas = shape.sectors.map((s) => s.area);
  const warpMin = warpFor(p) / 60;

  return (
    <LabFrame
      ref={el}
      title="Satellite"
      store={store as unknown as SimStore<Params, string>}
      scene={
        <OrbitScene
          p={p}
          live={live}
          layers={layers}
          onDragSatellite={(r0, phi) => {
            startDrag();
            store.getState().setParam("r0", r0);
            store.getState().setParam("phi", phi);
            store.getState().reset();
            store.getState().setPlaying(false);
          }}
          onDragVelocity={(v0, alpha) => {
            startDrag();
            store.getState().setParam("v0", v0);
            store.getState().setParam("alpha", alpha);
            store.getState().reset();
            store.getState().setPlaying(false);
          }}
          onDragEnd={() => store.getState().setPlaying(true)}
        />
      }
      controls={
        <>
          <p className="text-small text-muted">Drag the satellite to move it. Drag the blue ring to aim and set its speed.</p>
          <div className="grid gap-6">
            <Slider label="Launch speed" symbol="v_0" value={p.v0} min={0} max={14} step={0.05} digits={2} unit="km/s" unitSpoken="kilometres per second" onChange={set("v0")} />
            <Slider label="Start distance" symbol="r_0" value={p.r0} min={1.1} max={6.5} step={0.05} digits={2} unit="R⊕" unitSpoken="Earth radii" onChange={set("r0")} />
            <Slider label="Aim, from sideways" symbol="\alpha" value={p.alpha} min={-80} max={80} step={1} digits={0} unit="°" unitSpoken="degrees" onChange={set("alpha")} />
          </div>
          <SpeedGauge v0={p.v0} vc={vc} ve={ve} />
          <p className="flex items-baseline justify-between border-t border-fg pt-3">
            <span className="label-caps text-muted">Result</span>
            <span className={`font-serif text-h5 ${orbit.kind === "falls" || orbit.kind === "escape" ? "text-accent-text" : ""}`}>{KIND_TEXT[orbit.kind]}</span>
          </p>
          <LayerSwitch items={LAYERS} value={layers} onChange={(k, on) => store.getState().setLayer(k, on)} />
        </>
      }
      readouts={
        <>
          <Readout symbol="r" label="Distance" get={() => radius(live) / 1000} unit="km" digits={0} />
          <Readout symbol="v" label="Speed" get={() => speed(live) / 1000} unit="km/s" digits={2} accent="second" />
          <Readout symbol="t" label="Time" get={() => live.t / 3600} unit="h" digits={2} />
          <p className="num border-t border-rule py-2 text-micro text-faint">1 s here = {warpMin.toFixed(0)} min in orbit</p>
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 grid content-start gap-2 md:col-span-6">
            <FormulaCard
              name="Escape speed"
              tex="v_e = \sqrt{\dfrac{2GM}{r}} = \sqrt2\,v_c"
              live={`v_e = \\sqrt{\\dfrac{2 \\times 3.986\\times10^{14}}{${(r / 1e6).toFixed(2)}\\times10^{6}}} = ${ve.toFixed(2)}\\,\\text{km/s}`}
              note="Launch at $v_c$ for a circle. Anything between $v_c$ and $v_e$ (sideways) gives an ellipse. At $v_e$ or more it never comes back."
            />
            {Number.isFinite(orbit.T) && (
              <FormulaCard
                name="Kepler's third law"
                tex="T^2 = \dfrac{4\pi^2}{GM}\,a^3"
                live={`a = ${(orbit.a / 1000).toFixed(0)}\\,\\text{km},\\quad T = ${(orbit.T / 3600).toFixed(2)}\\,\\text{h},\\quad \\dfrac{T^2}{a^3} = ${((orbit.T * orbit.T) / orbit.a ** 3 * 1e14).toFixed(3)}\\times10^{-14}\\,\\text{s}^2/\\text{m}^3`}
                note="Change the speed or distance: $T^2/a^3$ stays the same for every orbit around the Earth."
              />
            )}
          </div>
          <div className="col-span-12 grid content-start gap-8 md:col-span-6">
            {areas.length > 0 && layers.sectors && (
              <div className="grid gap-2 border-t border-fg pt-4">
                <span className="label-caps text-muted">Kepler&rsquo;s second law, measured</span>
                <p className="text-small text-muted">
                  The orbit is cut into {SECTORS} slices of equal time. Their areas, computed from the path:
                </p>
                <p className="num text-body">
                  {Math.min(...areas).toFixed(4)} to {Math.max(...areas).toFixed(4)} <span className="text-faint">R⊕²</span>
                </p>
              </div>
            )}
            {layers.graph && (
              <LiveGraph
                ariaLabel="Speed against time. On an ellipse the speed rises near the Earth and falls far away."
                lines={[{ series: vs, quantity: "velocity", label: "v" }]}
                x={{ label: "Time", unit: "h" }}
                y={{ label: "Speed", unit: "km/s", domain: [0, 14] }}
                height={200}
                redrawKey={`${p.r0}-${p.v0}-${p.alpha}`}
              />
            )}
          </div>
        </div>
      }
    />
  );
}
