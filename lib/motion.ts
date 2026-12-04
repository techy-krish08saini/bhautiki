"use client";

import { useSyncExternalStore } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/** Easing names shared by GSAP and CSS (see --ease-out-3, --ease-expo). */
export const ease = {
  out: "power3.out",
  expo: "expo.out",
  inOut: "expo.inOut",
  /** Scroll scrubs are linear so the physics on screen stays honest. */
  scrub: "none",
} as const;

export const duration = { fast: 0.4, base: 0.7, slow: 1.2 } as const;

let registered = false;
export function registerGsap() {
  if (registered || typeof window === "undefined") return;
  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ ease: ease.out, duration: duration.base });
  registered = true;
}

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(cb: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** True when the student has asked the OS for less motion. */
export function useReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}

export { gsap, ScrollTrigger };
