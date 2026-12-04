"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { gsap, registerGsap, ScrollTrigger, useReducedMotion } from "@/lib/motion";
import { setLenis } from "@/lib/scroll";

/**
 * Lenis smooth scrolling, driven by GSAP's ticker so ScrollTrigger and Lenis
 * share one clock. Disabled entirely when reduced motion is requested.
 */
export function SmoothScroll() {
  const reduced = useReducedMotion();

  // ScrollTrigger measures its start/end points once and only re-measures on
  // window resize. Content that loads later (lazy sims, KaTeX, fonts) changes
  // the page height and leaves every trigger below it stale, so pinned scenes
  // switch step at the wrong place, skip steps, or flip between two. Re-measure
  // whenever the page height actually changes.
  useEffect(() => {
    registerGsap();
    let h = document.documentElement.scrollHeight;
    let timer = 0;
    const ro = new ResizeObserver(() => {
      const nh = document.documentElement.scrollHeight;
      if (Math.abs(nh - h) < 2) return;
      h = nh;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => ScrollTrigger.refresh(), 150);
    });
    ro.observe(document.body);
    return () => {
      ro.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    registerGsap();
    if (reduced) return;
    const lenis = new Lenis({ duration: 1.1, easing: (t) => 1 - Math.pow(1 - t, 4) });
    lenis.on("scroll", ScrollTrigger.update);
    setLenis(lenis);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      setLenis(null);
      lenis.destroy();
    };
  }, [reduced]);

  return null;
}
