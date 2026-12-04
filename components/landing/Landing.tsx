"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { registerGsap, ScrollTrigger, useReducedMotion } from "@/lib/motion";
import { scrollToY } from "@/lib/scroll";
import { RichText, Tex } from "@/components/ui/Tex";
import { LiveNumber } from "@/components/ui/LiveNumber";
import { createLandingState, STAGES, stageAt, type LandingState } from "./stages";

const LandingScene = dynamic(() => import("./LandingScene"), {
  ssr: false,
  loading: () => <div className="h-full w-full" />,
});

type StageCopy = { kicker: string; title: string; body: string; display?: boolean };

const COPY: StageCopy[] = [
  {
    kicker: "CBSE Physics · Class XI and XII",
    title: "Physics you can move.",
    body: "Every equation in your NCERT book describes something moving. Here you scroll it, drag it and change it, and watch the equation hold.",
    display: true,
  },
  {
    kicker: "§ 1 · Oscillation",
    title: "Pull it further. It takes the same time.",
    body: "Scrolling swings the pendulum wider. The period barely changes, because $T = 2\\pi\\sqrt{L/g}$ has no amplitude in it. At wide angles it grows a little. That is why the formula is for small swings.",
  },
  {
    kicker: "§ 2 · Gravitation",
    title: "Replace the string with gravity.",
    body: "Take the string away and give the bob sideways speed. A pull toward the centre bends its path into an ellipse. Each shaded slice is swept in the same time, and each has the same area. That is Kepler's second law.",
  },
  {
    kicker: "§ 3 · Electric field",
    title: "Same law, different source.",
    body: "Gravity and the electric force both fall off as $1/r^2$. The lines show which way a test mass, then a test charge, would be pushed. Bring in a negative charge and the lines bend to end on it.",
  },
  {
    kicker: "§ 4 · Electromagnetic waves",
    title: "Shake a charge. The shake travels.",
    body: "Move the charge up and down and the change in its field spreads out at speed $c$. The electric and magnetic fields oscillate at right angles to each other and to the direction of travel. That is light.",
  },
  {
    kicker: "§ 5 · Your syllabus",
    title: "Fourteen chapters a year. Start with yours.",
    body: "Each chapter follows the NCERT book. A real question, the idea built step by step, a lab, the formula, the exam traps, and a check.",
  },
];

function Readouts({ stage, stRef }: { stage: number; stRef: React.RefObject<LandingState> }) {
  const live = () => stRef.current.live;
  const row = (sym: string, label: string, node: ReactNode) => (
    <div className="flex items-baseline justify-between gap-6 border-t border-plate-rule py-2">
      <span className="flex items-baseline gap-2">
        <Tex className="text-small">{sym}</Tex>
        <span className="label-caps text-plate-muted">{label}</span>
      </span>
      <span className="text-small">{node}</span>
    </div>
  );
  const panels: ReactNode[] = [
    <>
      {row("L", "Length", <span className="num">2.50 <span className="text-plate-muted">m</span></span>)}
      {row("T", "Period", <LiveNumber get={() => live().Tmeasured} unit="s" digits={2} className="[&_.text-muted]:text-plate-muted" />)}
    </>,
    <>
      {row("\\theta_0", "Amplitude", <LiveNumber get={() => live().th0Deg} unit="°" digits={1} className="[&_.text-muted]:text-plate-muted" />)}
      {row("T", "Measured", <LiveNumber get={() => live().Tmeasured} unit="s" digits={3} className="[&_.text-muted]:text-plate-muted" />)}
      {row("2\\pi\\sqrt{L/g}", "Formula", <LiveNumber get={() => live().Tformula} unit="s" digits={3} className="[&_.text-muted]:text-plate-muted" />)}
    </>,
    <>
      {row("\\Delta t", "Each slice", <LiveNumber get={() => live().sectorDt} unit="s" digits={2} className="[&_.text-muted]:text-plate-muted" />)}
      {row("A_1", "Last slice", <LiveNumber get={() => live().A1} unit="u²" digits={3} className="[&_.text-muted]:text-plate-muted" />)}
      {row("A_2", "Slice before", <LiveNumber get={() => live().A2} unit="u²" digits={3} className="[&_.text-muted]:text-plate-muted" />)}
    </>,
    <>
      <div className="border-t border-plate-rule py-3">
        <Tex display className="text-small [&_.katex-display]:m-0 [&_.katex-display]:text-left">{"F = G\\,\\dfrac{m_1 m_2}{r^2}"}</Tex>
      </div>
      <div className="border-t border-plate-rule py-3">
        <Tex display className="text-small [&_.katex-display]:m-0 [&_.katex-display]:text-left">{"F = \\dfrac{1}{4\\pi\\varepsilon_0}\\,\\dfrac{q_1 q_2}{r^2}"}</Tex>
      </div>
    </>,
    <>
      <div className="border-t border-plate-rule py-3">
        <Tex display className="text-small [&_.katex-display]:m-0 [&_.katex-display]:text-left">{"c = f\\lambda,\\qquad \\vec E \\perp \\vec B \\perp \\vec c"}</Tex>
      </div>
      {row("c", "In vacuum", <span className="num">3.00 × 10⁸ <span className="text-plate-muted">m/s</span></span>)}
    </>,
    null,
  ];
  return (
    <div aria-hidden className="grid w-72 content-end">
      {panels.map((p, i) => (
        <div key={i} className={`col-start-1 row-start-1 self-end transition-opacity duration-500 ${i === stage ? "opacity-100" : "opacity-0"}`}>
          {p}
        </div>
      ))}
    </div>
  );
}

/**
 * The landing sequence: one 3D scene pinned for six screens. Scroll progress
 * drives the physics blends in LandingScene; the text reveals one idea per stage.
 */
export function Landing() {
  const root = useRef<HTMLElement>(null);
  const st = useRef<LandingState>(createLandingState());
  const bar = useRef<HTMLDivElement>(null);
  const texts = useRef<(HTMLDivElement | null)[]>([]);
  const [stage, setStage] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    registerGsap();
    st.current.reduced = reduced;
    const update = (raw: number) => {
      const i = stageAt(raw);
      const S = STAGES[i];
      // Reduced motion: each stage is a fixed diagram instead of a scrub.
      st.current.p = reduced ? S.still : raw;
      setStage(i);
      if (bar.current) bar.current.style.transform = `scaleX(${raw})`;
      const el = texts.current[i];
      if (el && !reduced) {
        const u = (raw - S.from) / (S.to - S.from);
        el.style.transform = `translate3d(0, ${(0.5 - u) * 48}px, 0)`; // gentle parallax
      }
    };
    const trig = ScrollTrigger.create({
      trigger: root.current,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => update(self.progress),
      onRefresh: (self) => update(self.progress),
    });
    update(trig.progress);
    return () => trig.kill();
  }, [reduced]);

  const goTo = (i: number) => {
    const el = root.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const len = el.offsetHeight - window.innerHeight;
    const target = (STAGES[i].from + STAGES[i].to) / 2;
    scrollToY(top + len * (i === 0 ? 0 : target));
  };

  return (
    <>
      <section
        ref={root}
        aria-label="Introduction: from a pendulum to light, in five steps"
        className="relative text-plate-fg"
        style={{ height: "640svh" }}
      >
        <div className="sticky top-0 h-svh overflow-hidden">
          <div className="absolute inset-0">
            <LandingScene stRef={st} stage={stage} />
          </div>

          {/* Scrim so text stays readable over the scene on small screens */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-plate via-plate/85 to-transparent lg:inset-y-0 lg:right-auto lg:left-0 lg:h-auto lg:w-[46%] lg:bg-gradient-to-r lg:via-plate/60" />

          {/* Stage text */}
          <div className="page-x pointer-events-none absolute inset-0 editorial-grid pt-16">
            <div className="col-span-12 grid items-end pb-24 lg:col-span-5 lg:col-start-3 lg:items-center lg:pb-0">
              {COPY.map((c, i) => (
                <div
                  key={i}
                  ref={(el) => {
                    texts.current[i] = el;
                  }}
                  className="col-start-1 row-start-1 will-change-transform"
                  aria-hidden={i !== stage}
                >
                  <div className="reveal-lines grid gap-6" data-active={i === stage}>
                    <p className="label-caps text-plate-muted">{c.kicker}</p>
                    {c.display ? (
                      <h1 className="text-display">{c.title}</h1>
                    ) : (
                      <h2 className="text-h2">{c.title}</h2>
                    )}
                    <p className="max-w-[44ch] text-lead text-plate-fg/80">
                      <RichText>{c.body}</RichText>
                    </p>
                    {i === 0 && (
                      <span className="flex items-center gap-4 pt-4">
                        <span className="relative block h-12 w-px overflow-hidden bg-plate-rule">
                          <span className="scroll-cue absolute inset-0 bg-plate-fg" />
                        </span>
                        <span className="label-caps text-plate-muted">Scroll to begin</span>
                      </span>
                    )}
                    {i === STAGES.length - 1 && (
                      <a href="#choose" className="label-caps pointer-events-auto flex h-10 w-fit items-center bg-paper px-4 text-ink transition-colors hover:bg-vermilion hover:text-paper">
                        Choose your class
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Stage index, left margin */}
          <nav aria-label="Introduction steps" className="absolute top-1/2 left-[clamp(16px,4vw,64px)] hidden -translate-y-1/2 lg:block">
            <ol className="grid gap-2">
              {STAGES.map((s, i) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    aria-current={i === stage ? "step" : undefined}
                    className={`group flex items-center gap-2 py-1 transition-colors ${i === stage ? "text-plate-fg" : "text-plate-muted hover:text-plate-fg"}`}
                  >
                    <span className={`block h-px transition-all duration-500 ease-out-3 ${i === stage ? "w-6 bg-vermilion" : "w-2 bg-current"}`} />
                    <span className="num text-micro">§{i}</span>
                    <span className={`label-caps transition-opacity duration-300 ${i === stage ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`}>
                      {s.label}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          {/* Live instrument readouts */}
          <div className="page-x absolute right-0 bottom-12 hidden lg:block">
            <Readouts stage={stage} stRef={st} />
          </div>

          {/* Progress hairline */}
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-plate-rule">
            <div ref={bar} className="h-full origin-left bg-vermilion" style={{ transform: "scaleX(0)" }} />
          </div>
        </div>
      </section>
    </>
  );
}
