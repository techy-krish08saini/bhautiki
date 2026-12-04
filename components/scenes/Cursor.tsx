"use client";

import { createContext, useContext, useEffect, useRef, type RefObject } from "react";

export type CursorMode = "default" | "grab" | "grabbing";

const CursorContext = createContext<{ setMode: (m: CursorMode) => void }>({ setMode: () => {} });

/** Scenes call this to show that something can be dragged. */
export function useSceneCursor() {
  return useContext(CursorContext);
}

export const CursorProvider = CursorContext.Provider;

/**
 * Crosshair cursor drawn over the canvas: precise, like a lab instrument.
 * Shown only on fine pointers and only while over the canvas itself.
 */
export function Cursor({
  container,
  modeRef,
}: {
  container: RefObject<HTMLElement | null>;
  modeRef: RefObject<CursorMode>;
}) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = container.current;
    const dot = el.current;
    if (!root || !dot) return;
    if (window.matchMedia("(pointer: coarse)").matches) return;
    let down = false;
    const move = (e: PointerEvent) => {
      const r = root.getBoundingClientRect();
      const onCanvas = e.target instanceof HTMLCanvasElement;
      dot.style.opacity = onCanvas ? "1" : "0";
      dot.style.transform = `translate3d(${e.clientX - r.left}px, ${e.clientY - r.top}px, 0)`;
      dot.dataset.mode = down ? (modeRef.current === "default" ? "default" : "grabbing") : modeRef.current;
    };
    const leave = () => (dot.style.opacity = "0");
    const pd = () => (down = true);
    const pu = () => (down = false);
    root.addEventListener("pointermove", move);
    root.addEventListener("pointerleave", leave);
    root.addEventListener("pointerdown", pd);
    window.addEventListener("pointerup", pu);
    return () => {
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
      root.removeEventListener("pointerdown", pd);
      window.removeEventListener("pointerup", pu);
    };
  }, [container, modeRef]);

  return (
    <div
      ref={el}
      aria-hidden
      data-mode="default"
      className="scene-cursor pointer-events-none absolute top-0 left-0 z-20 opacity-0 transition-opacity duration-150"
    >
      <style>{`
        .scene-cursor::before,.scene-cursor::after{content:"";position:absolute;background:var(--paper)}
        .scene-cursor::before{left:-10px;top:-0.5px;width:20px;height:1px}
        .scene-cursor::after{top:-10px;left:-0.5px;width:1px;height:20px}
        .scene-cursor>span{position:absolute;left:-5px;top:-5px;width:10px;height:10px;border:1px solid transparent;transition:border-color .15s,background .15s}
        .scene-cursor[data-mode="grab"]>span{border-color:var(--vermilion)}
        .scene-cursor[data-mode="grabbing"]>span{border-color:var(--vermilion);background:var(--vermilion)}
      `}</style>
      <span />
    </div>
  );
}
