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
import { createProjectileState, maxHeight, projectileAt, range, timeOfFlight, type ProjectileParams } from "./model";

const ProjectileScene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

export const useProjectileLab = createSimStore(
  { u: 20, theta: 40, h: 0 } as ProjectileParams,
  { velocity: true, components: true, acceleration: false, path: true, compare: false, graph: true },
);

const LAYERS = [
  { key: "velocity" as const, label: "Velocity", quantity: "velocity" as const },
  { key: "components" as const, label: "Components vₓ, v_y", quantity: "velocity" as const, dashed: true },
  { key: "acceleration" as const, label: "Acceleration g", quantity: "acceleration" as const },
  { key: "path" as const, label: "Predicted path, H and R" },
  { key: "compare" as const, label: "Path at 90° − θ" },
  { key: "graph" as const, label: "Velocity–time graph" },
];

const PAUSE_AFTER_LANDING = 1.2; // s, then the ball relaunches

export function ProjectileLab() {
  const store = useProjectileLab;
  const p = store((s) => s.params);
  const layers = store((s) => s.layers);
  const [live] = useState(() => createProjectileState(store.getState().params));
  const [vx] = useState(() => new Series(400));
  const [vy] = useState(() => new Series(400));
  const el = useRef<HTMLDivElement>(null);

  useSimLoop(
    store,
    (t, _dt, pp) => {
      // Exact solution: x = (u cos θ) t, y = h + (u sin θ) t − ½gt²
      projectileAt(pp, t, live);
      if (!live.landed) {
        vx.push(t, live.vx);
        vy.push(t, live.vy);
      } else if (t > timeOfFlight(pp) + PAUSE_AFTER_LANDING) {
        store.getState().clock.t = 0;
        vx.clear();
        vy.clear();
      }
    },
    {
      el,
      onReset: () => {
        vx.clear();
        vy.clear();
      },
    },
  );

  const set = (key: keyof ProjectileParams) => (v: number) => {
    store.getState().setParam(key, v);
    store.getState().reset();
  };

  const R = range(p);
  const H = maxHeight(p);
  const T = timeOfFlight(p);
  const level = p.h === 0;
  const th = p.theta.toFixed(0);

  return (
    <LabFrame
      ref={el}
      title="Projectile"
      store={store as unknown as SimStore<Params, string>}
      scene={<ProjectileScene p={p} live={live} layers={layers} />}
      controls={
        <>
          <div className="grid gap-6">
            <Slider label="Launch speed" symbol="u" value={p.u} min={5} max={30} step={0.5} digits={1} unit="m/s" unitSpoken="metres per second" onChange={set("u")} />
            <Slider label="Launch angle" symbol="\theta" value={p.theta} min={0} max={90} step={1} digits={0} unit="°" unitSpoken="degrees" onChange={set("theta")} />
            <Slider label="Launch height" symbol="h" value={p.h} min={0} max={20} step={1} digits={0} unit="m" unitSpoken="metres" onChange={set("h")} />
          </div>
          <LayerSwitch items={LAYERS} value={layers} onChange={(k, on) => store.getState().setLayer(k, on)} />
        </>
      }
      readouts={
        <>
          <Readout symbol="t" label="Time" get={() => live.t} unit="s" digits={2} />
          <Readout symbol="x" label="Across" get={() => live.x} unit="m" digits={1} />
          <Readout symbol="y" label="Height" get={() => live.y} unit="m" digits={1} />
          <Readout symbol="v_x" label="Horizontal" get={() => live.vx} unit="m/s" digits={2} accent="second" />
          <Readout symbol="v_y" label="Vertical" get={() => live.vy} unit="m/s" digits={2} accent="second" />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 grid content-start gap-2 md:col-span-6">
            {level ? (
              <FormulaCard
                name="Range on level ground"
                tex="R = \dfrac{u^2 \sin 2\theta}{g}"
                live={`R = \\dfrac{(${p.u.toFixed(1)})^2 \\sin(2 \\times ${th}^\\circ)}{9.8} = ${R.toFixed(2)}\\,\\text{m}`}
                note="Largest at $\theta = 45°$. Turn on the 90° − θ path: both land at the same point."
              />
            ) : (
              <FormulaCard
                name="Time of flight from a height"
                tex="h + (u\sin\theta)\,t - \tfrac12 g t^2 = 0"
                live={`t_F = ${T.toFixed(2)}\\,\\text{s},\\quad R = (u\\cos\\theta)\\,t_F = ${R.toFixed(2)}\\,\\text{m}`}
                note="The ball lands when its height is zero. Solve the quadratic and keep the positive root."
              />
            )}
            <FormulaCard
              name="Maximum height"
              tex="H = h + \dfrac{u^2 \sin^2\theta}{2g}"
              live={`H = ${p.h.toFixed(0)} + \\dfrac{(${p.u.toFixed(1)})^2 \\sin^2 ${th}^\\circ}{2 \\times 9.8} = ${H.toFixed(2)}\\,\\text{m}`}
            />
          </div>
          <div className="col-span-12 md:col-span-6">
            {layers.graph && (
              <LiveGraph
                ariaLabel="Velocity components against time. The horizontal part is a flat line; the vertical part falls in a straight line."
                lines={[
                  { series: vx, quantity: "velocity", dashed: true, label: "vₓ" },
                  { series: vy, quantity: "velocity", label: "v_y" },
                ]}
                x={{ label: "Time", unit: "s", domain: [0, Math.max(1, Math.ceil(T))] }}
                y={{ label: "Velocity", unit: "m/s", domain: [-35, 35] }}
                height={220}
                redrawKey={`${p.u}-${p.theta}-${p.h}`}
              />
            )}
          </div>
        </div>
      }
    />
  );
}
