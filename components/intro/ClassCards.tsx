"use client";

import { useRef, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import type { ClassChoice } from "@/lib/intro/store";

const UNIVERSES: { id: ClassChoice; numeral: string; topics: string[] }[] = [
  { id: "11", numeral: "XI", topics: ["Motion in a Straight Line", "Laws of Motion", "Work, Energy and Power", "Gravitation", "Thermodynamics", "Oscillations and Waves"] },
  { id: "12", numeral: "XII", topics: ["Electrostatics", "Current Electricity", "Magnetism", "Electromagnetic Induction", "Optics", "Modern Physics"] },
];

/** Leans a card towards the cursor (3D tilt); flat again when the cursor leaves. */
function tilt(e: RPointerEvent<HTMLElement>, reduced: boolean) {
  if (reduced || e.pointerType !== "mouse") return;
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
  el.style.transform = `perspective(900px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateZ(0)`;
  el.style.setProperty("--gx", `${(x + 0.5) * 100}%`);
  el.style.setProperty("--gy", `${(y + 0.5) * 100}%`);
}
function untilt(e: RPointerEvent<HTMLElement>) {
  e.currentTarget.style.transform = "";
}

/** A control that drifts a little towards the cursor. */
export function Magnetic({ children, reduced, strength = 0.25 }: { children: ReactNode; reduced: boolean; strength?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  return (
    <span
      ref={ref}
      className="inline-block transition-transform duration-300 ease-out"
      onPointerMove={(e) => {
        if (reduced || e.pointerType !== "mouse" || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        ref.current.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * strength}px, ${(e.clientY - r.top - r.height / 2) * strength}px)`;
      }}
      onPointerLeave={() => {
        if (ref.current) ref.current.style.transform = "";
      }}
    >
      {children}
    </span>
  );
}

export function ClassCards({ chosen, onChoose, onSkip, reduced }: { chosen: ClassChoice | null; onChoose: (c: ClassChoice) => void; onSkip: () => void; reduced: boolean }) {
  return (
    <div className="grid w-full justify-items-center gap-4">
      <p className="font-mono text-[11px] tracking-[0.32em] text-[#E8EDF5]/60 uppercase">Choose your universe</p>
      <div role="group" aria-label="Choose your class" className="grid w-full max-w-[820px] grid-cols-2 gap-2.5 sm:gap-4">
        {UNIVERSES.map((u) => {
          const selected = chosen === u.id;
          const faded = chosen !== null && !selected;
          return (
            <button
              key={u.id}
              type="button"
              data-card={u.id}
              aria-pressed={selected}
              onPointerMove={(e) => tilt(e, reduced)}
              onPointerLeave={untilt}
              onClick={() => onChoose(u.id)}
              className={`group relative overflow-hidden rounded-xl border px-3 py-3 text-left backdrop-blur-xl transition-[transform,opacity,border-color,background-color] duration-500 ease-out will-change-transform focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D8A66A] sm:px-6 sm:py-5 ${
                selected ? "scale-[1.04] border-[#D8A66A]/70 bg-[#081426]/80" : "border-[#E8EDF5]/12 bg-[#081426]/45 hover:border-[#E8EDF5]/30"
              } ${faded ? "scale-95 opacity-0" : ""}`}
              style={{ backgroundImage: "radial-gradient(400px circle at var(--gx, 50%) var(--gy, 0%), rgba(216,166,106,0.12), transparent 45%)" }}
            >
              <span className="flex items-baseline justify-between gap-4">
                <span className="font-mono text-[10px] tracking-[0.2em] text-[#D8A66A] uppercase sm:text-[11px] sm:tracking-[0.24em]">Class {u.id}</span>
                <span aria-hidden className="font-serif text-[26px] leading-none sm:text-[38px] text-[#E8EDF5]/90 transition-transform duration-500 group-hover:-translate-y-0.5">
                  {u.numeral}
                </span>
              </span>
              <ul className="mt-2 grid grid-cols-1 gap-x-4 gap-y-0.5 text-[11px] leading-snug text-[#E8EDF5]/75 sm:mt-3 sm:gap-y-1 sm:text-[12.5px] lg:grid-cols-2">
                {u.topics.map((t) => (
                  <li key={t} className="flex items-baseline gap-2">
                    <span aria-hidden className="hidden h-px w-3 shrink-0 translate-y-[-3px] bg-[#3A78A8] sm:block" />
                    {t}
                  </li>
                ))}
              </ul>
              <span className="mt-3 flex items-center gap-3 font-mono text-[10px] tracking-[0.18em] text-[#E8EDF5] uppercase sm:mt-4 sm:text-[11px] sm:tracking-[0.2em]">
                Enter<span className="hidden sm:inline"> this universe</span>
                <span aria-hidden className="block h-px w-6 bg-[#E8EDF5] transition-all duration-500 group-hover:w-12 group-hover:bg-[#D8A66A]" />
              </span>
            </button>
          );
        })}
      </div>
      <Magnetic reduced={reduced}>
        <button type="button" onClick={onSkip} className="font-mono text-[11px] tracking-[0.24em] text-[#E8EDF5]/55 uppercase underline-offset-4 hover:text-[#E8EDF5] hover:underline">
          Skip, just explore
        </button>
      </Magnetic>
    </div>
  );
}
