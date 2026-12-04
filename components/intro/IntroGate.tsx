"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { IntroOverlay } from "./IntroOverlay";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { holdScroll } from "@/lib/scroll";

export const INTRO_KEY = "bhautiki:intro";

/**
 * The intro plays on the first page of a visit (per browser session), and
 * again on /?intro. The decision cannot be made on the server, so the server
 * always renders the intro's dark cover; an inline script in <head> marks
 * <html data-intro="seen"> before the first paint when it should not show,
 * and CSS hides it, so returning pages never flash.
 */
/** Read once per page load: the flag is removed from the address straight afterwards, and must not be re-read. */
let forcedAtLoad: boolean | null = null;
const forced = () => (forcedAtLoad ??= new URLSearchParams(window.location.search).has("intro"));
const seen = () => {
  try {
    return sessionStorage.getItem(INTRO_KEY) === "seen";
  } catch {
    return false;
  }
};
const subscribe = () => () => {};

export function IntroGate() {
  const show = useSyncExternalStore(subscribe, () => forced() || !seen(), () => true);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!forced()) return;
    // Replaying: drop ?intro from the address and un-hide the cover
    delete document.documentElement.dataset.intro;
    const u = new URL(window.location.href);
    u.searchParams.delete("intro");
    window.history.replaceState(null, "", u.pathname + u.search + u.hash);
  }, []);

  if (!show || done) return null;
  const finish = () => {
    try {
      sessionStorage.setItem(INTRO_KEY, "seen");
    } catch {}
    document.documentElement.dataset.intro = "seen";
    holdScroll(false);
    setDone(true);
  };
  // If the intro ever crashes, drop it and show the site rather than trap the visitor behind its cover
  return (
    <ErrorBoundary fallback={() => null} onError={finish}>
      <IntroOverlay onDone={finish} />
    </ErrorBoundary>
  );
}

/** Runs in <head> before the first paint. */
export const introHeadScript = `try{if(sessionStorage.getItem("${INTRO_KEY}")==="seen"&&!/[?&]intro\\b/.test(location.search))document.documentElement.dataset.intro="seen"}catch(e){}`;
