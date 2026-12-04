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
import { describe, image, isMirror, signedF, type Element, type OpticsParams } from "./model";

const OpticsScene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full border border-plate-rule bg-plate/55" />,
});

export const useOpticsLab = createSimStore(
  { element: "convex-lens", u: 30, f: 15, h: 3 } as OpticsParams,
  { rays: true, extensions: true, pulses: true, marks: true, graph: true },
);

const LAYERS = [
  { key: "rays" as const, label: "Principal rays" },
  { key: "extensions" as const, label: "Virtual extensions (dashed)" },
  { key: "pulses" as const, label: "Light pulses (Play)", quantity: "force" as const },
  { key: "marks" as const, label: "F, 2F and C" },
  { key: "graph" as const, label: "Image distance graph" },
];

const ELEMENTS: { id: Element; label: string }[] = [
  { id: "convex-lens", label: "Convex lens" },
  { id: "concave-lens", label: "Concave lens" },
  { id: "concave-mirror", label: "Concave mirror" },
  { id: "convex-mirror", label: "Convex mirror" },
];

function ElementPicker({ value, onChange }: { value: Element; onChange: (e: Element) => void }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="label-caps mb-1 text-faint">Element</legend>
      <div role="radiogroup" className="grid grid-cols-2 gap-px border border-rule bg-rule">
        {ELEMENTS.map((e) => (
          <button
            key={e.id}
            type="button"
            role="radio"
            aria-checked={value === e.id}
            onClick={() => onChange(e.id)}
            className={`h-10 px-3 text-left text-small transition-colors ${value === e.id ? "bg-fg text-bg" : "bg-bg text-muted hover:text-fg"}`}
          >
            {e.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function OpticsLab() {
  const store = useOpticsLab;
  const p = store((s) => s.params);
  const layers = store((s) => s.layers);
  const [clock] = useState(() => store.getState().clock);
  const el = useRef<HTMLDivElement>(null);

  // Nothing moves except the light pulses, which read the store's clock.
  useSimLoop(store, () => {}, { el });

  const set = (key: keyof OpticsParams) => (v: number | string) => store.getState().setParam(key, v as never);
  const img = image(p);
  const mirror = isMirror(p.element);
  const f = signedF(p);
  const u = -p.u;
  const vText = img.atInfinity ? "\\infty" : img.v.toFixed(1);
  const fmtSigned = (x: number) => (x < 0 ? `(${x.toFixed(1)})` : x.toFixed(1));

  return (
    <LabFrame
      ref={el}
      title="Image formation"
      store={store as unknown as SimStore<Params, string>}
      scene={<OpticsScene p={p} layers={layers} clock={clock} onMoveObject={(v) => set("u")(v)} />}
      controls={
        <>
          <ElementPicker value={p.element} onChange={(e) => set("element")(e)} />
          <p className="text-small text-muted">Drag the object along the axis, or use the sliders.</p>
          <div className="grid gap-6">
            <Slider label="Object distance" symbol="|u|" value={p.u} min={3} max={70} step={0.5} digits={1} unit="cm" unitSpoken="centimetres" onChange={set("u")} />
            <Slider label="Focal length" symbol="|f|" value={p.f} min={5} max={25} step={0.5} digits={1} unit="cm" unitSpoken="centimetres" onChange={set("f")} />
            <Slider label="Object height" symbol="h" value={p.h} min={1} max={6} step={0.5} digits={1} unit="cm" unitSpoken="centimetres" onChange={set("h")} />
          </div>
          <p className="flex items-baseline justify-between gap-4 border-t border-fg pt-3">
            <span className="label-caps text-muted">Image</span>
            <span className="text-right font-serif text-h5">{describe(img)}</span>
          </p>
          <LayerSwitch items={LAYERS} value={layers} onChange={(k, on) => store.getState().setLayer(k, on)} />
        </>
      }
      readouts={
        <>
          <Readout symbol="u" label="Object" get={() => -store.getState().params.u} unit="cm" digits={1} />
          <Readout symbol="v" label="Image" get={() => image(store.getState().params).v} unit="cm" digits={1} accent="accent" />
          <Readout symbol="m" label="Magnification" get={() => image(store.getState().params).m} digits={2} />
          <Readout symbol="h'" label="Image height" get={() => image(store.getState().params).hImage} unit="cm" digits={2} />
        </>
      }
      below={
        <div className="editorial-grid gap-y-8">
          <div className="col-span-12 grid content-start gap-2 md:col-span-6">
            <FormulaCard
              name={mirror ? "Mirror formula" : "Lens formula"}
              tex={mirror ? "\\dfrac1v + \\dfrac1u = \\dfrac1f, \\qquad m = -\\dfrac vu" : "\\dfrac1v - \\dfrac1u = \\dfrac1f, \\qquad m = \\dfrac vu"}
              live={
                mirror
                  ? `\\dfrac1v = \\dfrac1{${fmtSigned(f)}} - \\dfrac1{${fmtSigned(u)}} \\Rightarrow v = ${vText}\\,\\text{cm},\\quad m = ${img.atInfinity ? "\\infty" : img.m.toFixed(2)}`
                  : `\\dfrac1v = \\dfrac1{${fmtSigned(f)}} + \\dfrac1{${fmtSigned(u)}} \\Rightarrow v = ${vText}\\,\\text{cm},\\quad m = ${img.atInfinity ? "\\infty" : img.m.toFixed(2)}`
              }
              note={
                mirror
                  ? "Sign convention: distances measured from the pole; in front of the mirror is negative. A concave mirror has $f < 0$."
                  : "Sign convention: distances measured from the optical centre; to the left (object side) is negative. A convex lens has $f > 0$."
              }
            />
          </div>
          <div className="col-span-12 md:col-span-6">
            {layers.graph && (
              <LiveGraph
                ariaLabel="Image distance against object distance. The image runs off to infinity when the object is at the focus."
                curves={[
                  {
                    label: "v(u)",
                    quantity: "force",
                    samples: 400,
                    f: (x) => {
                      const v = image({ ...p, u: x }).v;
                      return Math.abs(v) > 150 ? NaN : v;
                    },
                  },
                ]}
                marker={() => (img.atInfinity || Math.abs(img.v) > 150 ? null : [p.u, img.v])}
                x={{ label: "Object distance |u|", unit: "cm", domain: [0, 70] }}
                y={{ label: "Image distance v", unit: "cm", domain: [-100, 100] }}
                height={220}
                redrawKey={`${p.element}-${p.f}-${p.u}`}
              />
            )}
          </div>
        </div>
      }
    />
  );
}
