import type { Metadata } from "next";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Derivation } from "@/components/ui/Derivation";
import { MistakeNote } from "@/components/ui/MistakeNote";
import { TryIt } from "@/components/ui/TryIt";
import { QuickCheck } from "@/components/ui/QuickCheck";
import { QuantitySwatch } from "@/components/ui/QuantitySwatch";
import { Tex } from "@/components/ui/Tex";
import { SpringLab } from "@/components/simulations/spring/Lab";
import { SpringPinned } from "@/components/simulations/spring/Pinned";
import { ControlsDemo } from "./ControlsDemo";

export const metadata: Metadata = { title: "Design kit" };

const colours = [
  { name: "Ink", hex: "#12151C", varName: "--ink", role: "The night sky behind every page, and the tint of scene plates." },
  { name: "Paper", hex: "#F3EEE4", varName: "--paper", role: "Text, starlight, and lines in scenes." },
  { name: "Vermilion", hex: "#E2492F", varName: "--vermilion", role: "The one accent. Force and acceleration. Active state, focus." },
  { name: "Cobalt", hex: "#3E7CB1", varName: "--cobalt", role: "Velocity only. Second quantity in any scene." },
];

const type = [
  { token: "display", size: "112", sample: "Physics you can move", cls: "text-display font-serif" },
  { token: "h1", size: "80", sample: "Motion in a Plane", cls: "text-h1 font-serif" },
  { token: "h2", size: "56", sample: "Why does a ball curve?", cls: "text-h2 font-serif" },
  { token: "h3", size: "40", sample: "Velocity has two parts", cls: "text-h3 font-serif" },
  { token: "h5", size: "22", sample: "A ball is thrown at 20 m/s at 30° to the horizontal.", cls: "text-h5 font-serif" },
  { token: "lead", size: "18", sample: "Horizontal velocity never changes. Gravity only acts downward.", cls: "text-lead" },
  { token: "body", size: "16", sample: "Each scroll step shows one idea. Read it, then move the scene.", cls: "text-body" },
  { token: "label", size: "11", sample: "Launch angle · Interactive lab", cls: "label-caps" },
  { token: "mono", size: "14", sample: "u = 20.0 m/s   R = 40.82 m   g = 9.8 m/s²", cls: "num text-small" },
];

const spacing = [4, 8, 16, 24, 32, 48, 64, 96, 128, 192];

export default function KitPage() {
  return (
    <div className="page-x grid gap-32 pt-16 pb-48">
      <header className="editorial-grid gap-y-8">
        <p className="label-caps col-span-12 text-muted md:col-span-3">Design system · v0.1</p>
        <div className="col-span-12 grid gap-6 md:col-span-9">
          <h1 className="text-h1">The kit</h1>
          <p className="max-w-[56ch] text-lead text-muted">
            Every chapter is built from these parts. Four colours, three typefaces, one spacing scale. A colour always means
            the same physical quantity.
          </p>
        </div>
      </header>

      {/* 01 Colour */}
      <section className="grid gap-12">
        <SectionHeading number={1} kicker="Colour" title="Four colours. No more." intro="Neutrals are mixes of ink and paper. The accent marks what to look at." />
        <div className="grid grid-cols-2 gap-px border border-rule bg-rule md:grid-cols-4">
          {colours.map((c) => (
            <div key={c.name} className="grid gap-4 bg-bg p-4">
              <div className="aspect-[4/3] border border-rule" style={{ background: `var(${c.varName})` }} />
              <div className="flex items-baseline justify-between">
                <span className="font-serif text-h5">{c.name}</span>
                <span className="num text-micro text-muted">{c.hex}</span>
              </div>
              <p className="text-small text-muted">{c.role}</p>
            </div>
          ))}
        </div>
        <div className="editorial-grid gap-y-6">
          <p className="label-caps col-span-12 text-faint md:col-span-3">Text roles</p>
          <dl className="col-span-12 grid gap-px md:col-span-9 md:grid-cols-3">
            {[
              ["text-fg", "Primary text"],
              ["text-muted", "Secondary text"],
              ["text-faint", "Labels, metadata"],
              ["text-accent-text", "Accent text (AA)"],
              ["text-second-text", "Cobalt text (AA)"],
            ].map(([cls, label]) => (
              <div key={cls} className="border-t border-rule py-2">
                <dt className={`text-body ${cls}`}>{label}</dt>
                <dd className="num text-micro text-faint">{cls}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 02 Quantities */}
      <section className="grid gap-12">
        <SectionHeading
          number={2}
          kicker="Quantities"
          title="Colour and line style carry meaning."
          intro="Force and acceleration share vermilion because a = F/m points the same way. Components are dashed. This survives colour-blindness and print."
        />
        <ul className="grid gap-px border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-3">
          {(
            [
              ["force", false, "Force", "\\vec F"],
              ["acceleration", false, "Acceleration", "\\vec a"],
              ["velocity", false, "Velocity", "\\vec v"],
              ["velocity", true, "Velocity component", "v_x,\\ v_y"],
              ["field", false, "Field", "\\vec E,\\ \\vec g"],
              ["position", false, "Position, path", "\\vec r"],
            ] as const
          ).map(([q, dashed, label, tex]) => (
            <li key={label} className="flex items-center justify-between gap-4 bg-bg p-4">
              <span className="flex items-center gap-4">
                <QuantitySwatch quantity={q} dashed={dashed} width={40} />
                <span className="text-small">{label}</span>
              </span>
              <Tex className="text-muted">{tex}</Tex>
            </li>
          ))}
        </ul>
      </section>

      {/* 03 Type */}
      <section className="grid gap-12">
        <SectionHeading number={3} kicker="Type" title="Newsreader, Inter Tight, JetBrains Mono." intro="Serif to read and to title. Grotesque for interface. Mono for every number and unit." />
        <ol className="grid">
          {type.map((t) => (
            <li key={t.token} className="grid items-baseline gap-2 border-t border-rule py-6 md:grid-cols-[160px_1fr]">
              <span className="num text-micro text-faint">
                {t.token} · {t.size}px
              </span>
              <span className={t.cls}>{t.sample}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* 04 Spacing */}
      <section className="grid gap-12">
        <SectionHeading number={4} kicker="Spacing" title="An 8px system." intro="4px is allowed for tight pairs only. Tailwind steps map directly: p-2 = 8px, p-4 = 16px." />
        <ol className="grid gap-2">
          {spacing.map((s) => (
            <li key={s} className="grid grid-cols-[64px_1fr] items-center gap-4">
              <span className="num text-micro text-muted">{s}</span>
              <span className="block h-2 bg-fg" style={{ width: s }} />
            </li>
          ))}
        </ol>
      </section>

      {/* 05 Controls */}
      <section className="grid gap-12">
        <SectionHeading number={5} kicker="Controls" title="Sliders, layers, live graphs." intro="Every control has a label, a unit and a value read out to screen readers. The graph and formula update as you drag." />
        <ControlsDemo />
      </section>

      {/* 06 Derivation */}
      <section className="grid gap-12">
        <SectionHeading number={6} kicker="Derivation" title="One step at a time." intro="Each line comes with the reason it is allowed. The student asks for the next step." />
        <div className="editorial-grid">
          <div className="col-span-12 lg:col-span-9 lg:col-start-4">
            <Derivation
              title="Range of a projectile"
              steps={[
                { tex: "x = (u\\cos\\theta)\\,t,\\quad y = (u\\sin\\theta)\\,t - \\tfrac12 g t^2", why: "Horizontal motion has no acceleration. Vertical motion has $-g$." },
                { tex: "y = 0 \\Rightarrow t_F = \\dfrac{2u\\sin\\theta}{g}", why: "The ball lands when it is back at $y = 0$. Ignore the root $t = 0$." },
                { tex: "R = (u\\cos\\theta)\\,t_F = \\dfrac{2u^2\\sin\\theta\\cos\\theta}{g}", why: "Range is the horizontal distance covered in the time of flight." },
                { tex: "R = \\dfrac{u^2 \\sin 2\\theta}{g}", why: "Use $2\\sin\\theta\\cos\\theta = \\sin 2\\theta$." },
              ]}
            />
          </div>
        </div>
      </section>

      {/* 07 Pinned scene */}
      <section className="grid gap-12">
        <SectionHeading number={7} kicker="Pinned scene" title="Scroll reveals one idea per step." intro="The scene stays put while the text moves. With reduced motion turned on, each step shows a fixed diagram instead." />
        <SpringPinned />
      </section>

      {/* 08 Lab */}
      <section className="grid gap-12">
        <SectionHeading number={8} kicker="Interactive lab" title="Physics from the formula, every frame." intro="This lab computes x = A cos ωt directly. Drag the scene to rotate it. Space pauses, S slows time, R resets." />
        <SpringLab />
      </section>

      {/* 09 Assessment */}
      <section className="grid gap-12">
        <SectionHeading number={9} kicker="Mistakes and checks" title="Name the mistake, then test it." />
        <div className="grid">
          <MistakeNote
            title="Velocity at the top"
            wrong="At the highest point, the velocity of a projectile is zero."
            right="Only the vertical component is zero. The horizontal component $u\cos\theta$ is unchanged."
            why="Nothing acts horizontally, so $v_x$ stays constant throughout the flight."
          />
          <MistakeNote
            kind="trap"
            title="Degrees vs radians"
            wrong="$\sin 2\theta$ with $\theta = 30$ in radian mode."
            right="Check your calculator is in degree mode. $\sin 60° = 0.866$."
          />
        </div>
        <div className="editorial-grid gap-y-16">
          <div className="col-span-12 lg:col-span-6">
            <TryIt
              prompt="A ball is thrown at 20 m/s at 30° above the horizontal. How far away does it land?"
              given={["$u = 20$ m/s", "$\\theta = 30°$", "$g = 9.8$ m/s²"]}
              answer={35.35}
              unit="m"
              hint="Use $R = u^2 \sin 2\theta / g$. What is $\sin 60°$?"
              solution={[
                { tex: "R = \\dfrac{u^2 \\sin 2\\theta}{g}", why: "Level ground, so the range formula applies." },
                { tex: "R = \\dfrac{20^2 \\times \\sin 60^\\circ}{9.8} = \\dfrac{400 \\times 0.866}{9.8}", why: "Substitute. Keep units in SI." },
                { tex: "R \\approx 35.3\\ \\text{m}", why: "Round to three significant figures." },
              ]}
            />
          </div>
          <div className="col-span-12">
            <QuickCheck
              questions={[
                {
                  type: "mcq",
                  prompt: "For the same speed, which pair of angles gives the same range?",
                  options: ["20° and 40°", "30° and 60°", "45° and 90°", "10° and 20°"],
                  answer: 1,
                  explain: "$\\sin 2\\theta$ is the same for $\\theta$ and $90° - \\theta$. So 30° and 60° land at the same point.",
                },
                {
                  type: "numerical",
                  prompt: "A 2 kg block on a spring of $k = 50$ N/m. What is the period?",
                  answer: 1.257,
                  unit: "s",
                  explain: "$T = 2\\pi\\sqrt{m/k} = 2\\pi\\sqrt{2/50} = 2\\pi \\times 0.2 = 1.26$ s.",
                },
              ]}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
