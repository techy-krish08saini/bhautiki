"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { chapterKey, useProgress, useProgressReady } from "@/lib/store/progress";
import type { SectionId } from "@/lib/sections";

/** Marks a section done when this point scrolls into view. */
export function SeenMarker({ id, cls, slug }: { id: SectionId; cls: string; slug: string }) {
  const end = useRef<HTMLDivElement>(null);
  const ready = useProgressReady();
  useEffect(() => {
    const el = end.current;
    if (!ready || !el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        useProgress.getState().complete(chapterKey(cls, slug), id);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [ready, cls, slug, id]);
  return <div ref={end} aria-hidden className="h-px" />;
}

/**
 * A chapter section. It counts as done once the student reaches its end
 * (a jump past it does not count). Sections with their own rule pass
 * auto={false}: formulas count once opened and read, the quick check once finished.
 */
export function Tracked({
  id,
  cls,
  slug,
  auto = true,
  children,
}: {
  id: SectionId;
  cls: string;
  slug: string;
  /** Mark done on reaching the end. Off for sections with their own rule. */
  auto?: boolean;
  children: ReactNode;
}) {
  return (
    <section id={id} tabIndex={-1} aria-labelledby={`${id}-title`} className="grid min-w-0 scroll-mt-6 gap-12 outline-none [&>*]:min-w-0">
      {children}
      {auto && <SeenMarker id={id} cls={cls} slug={slug} />}
    </section>
  );
}
