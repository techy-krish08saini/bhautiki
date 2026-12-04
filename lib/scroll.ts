import type Lenis from "lenis";

/** The active Lenis instance, if smooth scrolling is on. Set by <SmoothScroll>. */
let lenis: Lenis | null = null;

export function setLenis(l: Lenis | null) {
  lenis = l;
}

/** Scroll to a page Y position, through Lenis when it is running. */
export function scrollToY(y: number, { immediate = false } = {}) {
  if (lenis) lenis.scrollTo(y, { immediate, duration: 1.2 });
  else window.scrollTo({ top: y, behavior: immediate ? "auto" : "smooth" });
}

/** Hold the page still (while a full-screen overlay is open), then let it scroll again. */
export function holdScroll(on: boolean) {
  if (on) lenis?.stop();
  else lenis?.start();
  document.documentElement.style.overflow = on ? "hidden" : "";
}
