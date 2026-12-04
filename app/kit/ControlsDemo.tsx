"use client";

import { useState } from "react";
import { Slider } from "@/components/ui/Slider";
import { LayerSwitch } from "@/components/ui/LayerSwitch";
import { Button } from "@/components/ui/Button";
import { SimControls } from "@/components/ui/SimControls";
import { LiveGraph } from "@/components/ui/LiveGraph";
import { FormulaCard } from "@/components/ui/FormulaCard";

const g = 9.8;

export function ControlsDemo() {
  const [angle, setAngle] = useState(40);
  const [speed, setSpeed] = useState(20);
  const [layers, setLayers] = useState({ velocity: true, components: false, force: true, field: false });
  const [playing, setPlaying] = useState(true);
  const [slow, setSlow] = useState(false);

  // Range of a projectile on level ground: R = u² sin 2θ / g  [m]
  const th = (angle * Math.PI) / 180;
  const R = (speed * speed * Math.sin(2 * th)) / g;

  return (
    <div className="editorial-grid gap-y-12">
      <div className="col-span-12 grid content-start gap-8 md:col-span-5">
        <Slider label="Launch angle" symbol="\theta" value={angle} min={5} max={85} step={1} digits={0} unit="°" unitSpoken="degrees" onChange={setAngle} />
        <Slider label="Launch speed" symbol="u" value={speed} min={5} max={40} step={0.5} digits={1} unit="m/s" unitSpoken="metres per second" onChange={setSpeed} hint="Arrow keys move one step. Page Up and Page Down move ten." />
        <LayerSwitch
          items={[
            { key: "velocity", label: "Velocity", quantity: "velocity" },
            { key: "components", label: "Components", quantity: "velocity", dashed: true },
            { key: "force", label: "Weight", quantity: "force" },
            { key: "field", label: "Field lines", quantity: "field" },
          ]}
          value={layers}
          onChange={(k, on) => setLayers((s) => ({ ...s, [k]: on }))}
        />
        <SimControls playing={playing} slowMo={slow} onTogglePlay={() => setPlaying((p) => !p)} onSlowMo={setSlow} onReset={() => { setAngle(40); setSpeed(20); }} />
        <div className="flex flex-wrap gap-2">
          <Button variant="primary">Primary</Button>
          <Button>Outline</Button>
          <Button variant="ghost">Ghost</Button>
        </div>
      </div>
      <div className="col-span-12 grid content-start gap-8 md:col-span-6 md:col-start-7">
        <LiveGraph
          ariaLabel="Range against launch angle. Peaks at 45 degrees."
          curves={[{ f: (a) => (speed * speed * Math.sin((2 * a * Math.PI) / 180)) / g, label: "R(θ)", quantity: "position" }]}
          marker={() => [angle, R]}
          x={{ label: "Launch angle", unit: "°", domain: [0, 90] }}
          y={{ label: "Range", unit: "m" }}
          redrawKey={speed}
          height={220}
        />
        <FormulaCard
          name="Horizontal range"
          tex="R = \dfrac{u^2 \sin 2\theta}{g}"
          live={`R = \\dfrac{(${speed.toFixed(1)})^2 \\sin(2 \\times ${angle}^\\circ)}{9.8} = ${R.toFixed(2)}\\,\\text{m}`}
          note="The range is largest at $\theta = 45°$, where $\sin 2\theta = 1$. Angles that add to 90° give the same range."
        />
      </div>
    </div>
  );
}
