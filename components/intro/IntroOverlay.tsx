"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { detectTier } from "@/lib/perf";
import { gsap, registerGsap, useReducedMotion } from "@/lib/motion";
import { holdScroll } from "@/lib/scroll";
import { TASKS, easeShown, isReady, progressOf, statusLine } from "@/lib/intro/readiness";
import { FINAL_VIEW, cinema, motion, useIntro, useUniverse, type ClassChoice } from "@/lib/intro/store";
import { ClassCards, Magnetic } from "./ClassCards";
import { MONTAGE } from "./montage";
import { CssCosmos } from "./CssCosmos";
import { startSound, stopSound, whoosh } from "./sound";

const CosmosScene = dynamic(() => import("./CosmosScene"), { ssr: false });

const BRAND = "BHAUTIKI";
/** Where the opening camera starts (the timeline takes it from here). */
const START = { dist: 46, elev: 0.13, azim: 0.55, tilt: 0.04, mass: 0, disk: 0, heat: 0.7, spin: 1, stars: 0, objects: 0, dust: 0, warp: 0, montage: 0, journey: 0 };
const FINAL = { dist: FINAL_VIEW.dist, elev: FINAL_VIEW.elev, azim: FINAL_VIEW.azim, tilt: FINAL_VIEW.tilt, mass: 1, disk: 1, heat: 1, spin: 1.3, stars: 1, objects: 1, dust: 1, warp: 0, montage: 0, journey: 0 };
/** The journey starts after the dive; each of the seven scenes lasts SCENE seconds. */
const JOURNEY_AT = 3.3, SCENE = 1.25;

const noop = () => () => {};

/** Start every readiness task; each finishes on a real signal or gives up after its timeout. */
function trackReadiness(webgl: boolean) {
  const { setTask } = useIntro.getState();
  const timers = TASKS.map((t) => window.setTimeout(() => setTask(t.id, "skipped"), t.timeout));
  if (document.readyState === "complete") setTask("page", "done");
  else window.addEventListener("load", () => setTask("page", "done"), { once: true });
  if ("fonts" in document) document.fonts.ready.then(() => setTask("fonts", "done"), () => setTask("fonts", "skipped"));
  else setTask("fonts", "done");
  Promise.all([import("three"), import("@react-three/fiber"), import("@/components/landing/LandingScene")]).then(
    () => setTask("scenes", "done"),
    () => setTask("scenes", "skipped"),
  );
  if (!webgl) setTask("cosmos", "skipped");
  return () => timers.forEach((t) => window.clearTimeout(t));
}

/** Make everything behind the intro unreachable by keyboard and screen readers while it is open. */
function setBackgroundInert(on: boolean) {
  for (const el of Array.from(document.body.children)) {
    if (el.id === "intro" || el.tagName === "SCRIPT") continue;
    (el as HTMLElement).inert = on;
  }
}

export function IntroOverlay({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const webgl = useSyncExternalStore(noop, () => detectTier() !== "none", () => true);
  const tasks = useIntro((s) => s.tasks);
  const sound = useIntro((s) => s.sound);
  const ready = isReady(tasks);
  const [timelineDone, setTimelineDone] = useState(false);
  const [chosen, setChosen] = useState<ClassChoice | null>(null);
  const [leaving, setLeaving] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLParagraphElement>(null);
  const word = useRef<HTMLParagraphElement>(null);
  const caption = useRef<HTMLParagraphElement>(null);
  const fade = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const brand = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const pct = useRef<HTMLSpanElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  const exitTl = useRef<gsap.core.Timeline | null>(null);

  // Readiness, scroll lock, keyboard
  useEffect(() => {
    const stopTracking = trackReadiness(webgl);
    holdScroll(true);
    setBackgroundInert(true);
    return () => {
      stopTracking();
      holdScroll(false);
      setBackgroundInert(false);
    };
  }, [webgl]);

  // Sound follows the toggle
  useEffect(() => {
    if (sound) startSound();
    else stopSound();
  }, [sound]);
  useEffect(() => () => stopSound(), []);

  // The cinematic timeline
  useEffect(() => {
    registerGsap();
    motion.reduced = reduced;
    Object.assign(cinema, START);
    const q = (sel: string) => root.current?.querySelectorAll(sel) ?? [];
    if (reduced) {
      // A still frame: the black hole, the brand and the choice, with no movement
      Object.assign(cinema, FINAL);
      gsap.set([brand.current, "[data-after-brand]"], { opacity: 1, y: 0, filter: "none" });
      gsap.set(q("[data-letter]"), { opacity: 1, y: 0, filter: "none" });
      queueMicrotask(() => setTimelineDone(true));
      return;
    }
    const tl = gsap.timeline({ defaults: { ease: "power2.out" }, onComplete: () => setTimelineDone(true) });
    const say = (w: string, c: string) => {
      if (word.current) word.current.textContent = w;
      if (caption.current) caption.current.textContent = c;
    };
    // 1. The black hole forms out of the stars (0 – 2.0 s)
    tl.to(cinema, { stars: 1, dust: 1, duration: 1.0, ease: "sine.out" }, 0)
      .to(cinema, { mass: 1, duration: 1.5, ease: "power2.inOut" }, 0.1)
      .to(cinema, { disk: 1, duration: 1.4, ease: "power1.inOut" }, 0.4)
      .to(cinema, { dist: 26, azim: 0.6, duration: 2.0, ease: "power2.inOut" }, 0)
      .fromTo(line.current, { opacity: 0, y: 12, filter: "blur(10px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.8 }, 0.25)
      .to(line.current, { opacity: 0, filter: "blur(8px)", duration: 0.5, ease: "power2.in" }, 1.6);
    // 2. Into the black hole (2.0 – 3.3 s): crossing the horizon, every ray is captured and the screen goes black
    tl.add(() => whoosh(), 2.0)
      .to(cinema, { elev: 0.02, tilt: 0, duration: 0.7, ease: "sine.inOut" }, 2.0)
      .to(cinema, { dist: 0.6, warp: 1, spin: 3, duration: 1.2, ease: "power3.in" }, 2.05)
      .to(fade.current, { opacity: 1, duration: 0.15, ease: "power2.in" }, 3.1);
    // 3. The journey (3.3 – 12.05 s): light bursts out of the singularity and flows through seven topics
    const DUR = MONTAGE.length * SCENE;
    tl.add(() => Object.assign(cinema, { montage: 1, mass: 0, disk: 0, warp: 0, spin: 1, objects: 0, journey: 0 }), JOURNEY_AT)
      .to(fade.current, { opacity: 0, duration: 0.35, ease: "power2.out" }, JOURNEY_AT)
      .to(cinema, { journey: MONTAGE.length, duration: DUR, ease: "none" }, JOURNEY_AT);
    MONTAGE.forEach((m, i) => {
      const at = JOURNEY_AT + i * SCENE;
      tl.add(() => {
        say(m.word, `${m.tag} · ${m.caption}`);
        whoosh();
      }, at + 0.15)
        .fromTo(word.current, { opacity: 0, letterSpacing: "0.45em", filter: "blur(12px)" }, { opacity: 1, letterSpacing: "0.22em", filter: "blur(0px)", duration: 0.4 }, at + 0.15)
        .fromTo(caption.current, { opacity: 0, y: 6, filter: "blur(0px)" }, { opacity: 0.8, y: 0, filter: "blur(0px)", duration: 0.35 }, at + 0.25)
        .to([word.current, caption.current], { opacity: 0, filter: "blur(8px)", duration: 0.25, ease: "power2.in" }, at + SCENE * 0.74);
    });
    // 4. Everything collapses to a point; a flash, and we are back among the stars with the brand (12.05 – 13.8 s)
    const OUT = JOURNEY_AT + DUR;
    tl.to(flash.current, { opacity: 0.9, duration: 0.12, ease: "power2.in" }, OUT - 0.1)
      .add(() => Object.assign(cinema, { montage: 0, mass: 1, disk: 1, heat: 1, spin: 1.3, stars: 1, warp: 0.4, dist: 70, elev: FINAL.elev, azim: FINAL.azim + 0.3, tilt: FINAL.tilt }), OUT + 0.02)
      .to(flash.current, { opacity: 0, duration: 0.9, ease: "power2.out" }, OUT + 0.05)
      .to(cinema, { dist: FINAL.dist, azim: FINAL.azim, warp: 0, duration: 1.6, ease: "power3.out" }, OUT + 0.02)
      .to(cinema, { objects: 1, duration: 1.6, ease: "none" }, OUT + 0.3)
      .fromTo(brand.current, { opacity: 0 }, { opacity: 1, duration: 0.01 }, OUT + 0.25)
      .fromTo(q("[data-letter]"), { opacity: 0, y: 30, filter: "blur(14px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.9, stagger: 0.05, ease: "power3.out" }, OUT + 0.25)
      .fromTo(q("[data-after-brand]"), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.15 }, OUT + 0.8);
    return () => {
      tl.kill();
    };
  }, [reduced]);

  // Progress: eases towards the real value, never ahead of it
  useEffect(() => {
    let raf = 0, shown = 0, last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const t = useIntro.getState().tasks;
      shown = easeShown(shown, progressOf(t), (now - last) / 1000);
      last = now;
      if (bar.current) bar.current.style.transform = `scaleX(${shown})`;
      if (pct.current) pct.current.textContent = `${Math.floor(shown * 100)}%`;
      if (status.current) status.current.textContent = statusLine(t);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  /** Leave the intro: fly into the hole, fade out, then show the site (and the chosen class). */
  const leave = (cls: ClassChoice | null) => {
    if (leaving) return;
    setLeaving(true);
    if (cls) {
      setChosen(cls);
      useUniverse.getState().choose(cls);
    }
    const finish = () => {
      onDone();
      if (cls && window.location.pathname === "/") router.push(`/chapters#class-${cls}`);
    };
    if (reduced) {
      gsap.to(root.current, { opacity: 0, duration: 0.25, onComplete: finish });
      return;
    }
    whoosh();
    exitTl.current = gsap
      .timeline({ onComplete: finish })
      .to(cinema, { dist: 7, warp: 1, objects: 0, duration: 1.3, ease: "power3.in" }, cls ? 0.45 : 0)
      .to(root.current, { opacity: 0, duration: 0.6, ease: "power2.in" }, cls ? 1.15 : 0.7);
  };
  useEffect(() => () => void exitTl.current?.kill(), []);

  // Escape skips the intro
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") leave(null);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const choosing = timelineDone && ready;

  return (
    <div
      id="intro"
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label="Bhautiki: welcome"
      className="fixed inset-0 z-[100] overflow-hidden bg-[#03050B] font-sans text-[#E8EDF5] select-none"
    >
      {webgl ? <CosmosScene /> : <CssCosmos />}

      {/* Black between cuts: the dive's end, and each change of scene */}
      <div ref={fade} aria-hidden className="pointer-events-none absolute inset-0 bg-[#03050B] opacity-0" />
      <div ref={flash} aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,#E8EDF5,rgba(216,166,106,0.6)_35%,transparent_75%)] opacity-0" />

      {/* Readable text needs a little shade at the bottom */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-[#03050B]/85 via-[#03050B]/35 to-transparent" />

      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-4 sm:p-8">
        <span data-after-brand className="hidden font-mono text-[11px] tracking-[0.28em] text-[#E8EDF5]/60 uppercase opacity-0 sm:inline">
          Bhautiki · CBSE Physics XI &amp; XII
        </span>
        <div className="pointer-events-auto flex items-center gap-5">
          <Magnetic reduced={reduced}>
            <button
              type="button"
              aria-pressed={sound}
              onClick={() => useIntro.getState().setSound(!sound)}
              className="flex items-center gap-2 font-mono text-[11px] tracking-[0.22em] text-[#E8EDF5]/70 uppercase hover:text-[#E8EDF5]"
            >
              <span aria-hidden className="flex h-3 items-end gap-[2px]">
                {[0.5, 1, 0.7, 0.9].map((h, i) => (
                  <span key={i} className={`w-[2px] bg-current ${sound && !reduced ? "intro-eq" : ""}`} style={{ height: `${sound ? h * 100 : 25}%`, animationDelay: `${i * 0.15}s` }} />
                ))}
              </span>
              <span className="sr-only sm:not-sr-only">Sound {sound ? "on" : "off"}</span>
            </button>
          </Magnetic>
          <Magnetic reduced={reduced}>
            <button type="button" onClick={() => leave(null)} className="rounded-full border border-[#E8EDF5]/25 px-4 py-2 font-mono text-[11px] tracking-[0.22em] uppercase hover:border-[#E8EDF5]/60">
              Skip intro
            </button>
          </Magnetic>
        </div>
      </header>

      {/* Phase 1 line and the five words sit in the lower middle, clear of the black hole */}
      <div className="pointer-events-none absolute inset-x-0 top-[62%] grid justify-items-center px-6 text-center">
        <p ref={line} className="max-w-[34ch] font-serif text-[clamp(1.25rem,1rem+1.2vw,2rem)] leading-snug italic opacity-0">
          Somewhere, beyond the boundaries of space and time…
        </p>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-[73%] grid justify-items-center gap-3 px-6 text-center">
        <p ref={word} aria-live="polite" className="pl-[0.22em] font-serif text-[clamp(1.9rem,1rem+4vw,4.4rem)] leading-none tracking-[0.22em] uppercase opacity-0 [text-shadow:0_0_30px_rgba(3,5,11,0.9)]" />
        <p ref={caption} className="max-w-[44ch] text-[13px] leading-snug text-[#E8EDF5]/70 opacity-0" />
      </div>

      {/* Phase 4: brand, progress, choice */}
      <div className="absolute inset-x-0 bottom-0 grid max-h-full justify-items-center gap-4 overflow-y-auto px-5 pt-10 pb-[max(3.5vh,18px)] text-center">
        <div ref={brand} className="opacity-0">
          <h1 aria-label={BRAND} className="pl-[0.28em] font-serif text-[clamp(2.4rem,1.2rem+5vw,4.8rem)] leading-none tracking-[0.28em] text-[#E8EDF5] [text-shadow:0_0_40px_rgba(3,5,11,0.9)]">
            {BRAND.split("").map((ch, i) => (
              <span key={i} data-letter aria-hidden className="inline-block opacity-0">
                {ch}
              </span>
            ))}
          </h1>
        </div>
        <p data-after-brand className="font-serif text-[clamp(1rem,0.9rem+0.5vw,1.3rem)] text-[#E8EDF5]/85 italic opacity-0 [text-shadow:0_0_20px_rgba(3,5,11,0.95)]">
          Understand the universe. One concept at a time.
        </p>
        <div data-after-brand className={`grid justify-items-center gap-2 opacity-0 transition-opacity duration-700 ${choosing ? "hidden" : ""}`}>
          <p className="font-mono text-[11px] tracking-[0.24em] text-[#E8EDF5]/65 uppercase">
            {ready ? "Your universe of physics is ready" : "Preparing your universe of physics…"}
          </p>
          <div className="relative h-px w-[min(420px,72vw)] overflow-hidden bg-[#E8EDF5]/15" role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progressOf(tasks) * 100)}>
            <div ref={bar} className="absolute inset-0 origin-left bg-gradient-to-r from-[#3A78A8] via-[#E8EDF5] to-[#D8A66A]" style={{ transform: "scaleX(0)" }} />
            {!ready && !reduced && <div className="intro-glint absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-[#E8EDF5]/70 to-transparent" />}
          </div>
          <p className={`flex gap-4 font-mono text-[10px] tracking-[0.18em] text-[#E8EDF5]/50 uppercase ${ready && tasks.cosmos !== "skipped" ? "invisible" : ""}`}>
            <span ref={pct}>0%</span>
            <span ref={status} aria-live="polite" />
          </p>
        </div>
        <div className={`w-full transition-[opacity,transform] duration-700 ease-out ${choosing ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"}`} aria-hidden={!choosing}>
          <ClassCards chosen={chosen} reduced={reduced} onChoose={(c) => leave(c)} onSkip={() => leave(null)} />
        </div>
      </div>

      <noscript>
        <style>{`#intro{display:none!important}`}</style>
      </noscript>
    </div>
  );
}
