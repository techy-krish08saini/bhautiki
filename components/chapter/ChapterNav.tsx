"use client";

import { useEffect, useRef, useState } from "react";
import { scrollToY } from "@/lib/scroll";
import { chapterKey, useProgress, useProgressReady } from "@/lib/store/progress";
import type { SectionId } from "@/lib/sections";

export type NavSection = { id: SectionId; label: string };

function goTo(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  scrollToY(el.getBoundingClientRect().top + window.scrollY - 24);
  history.replaceState(null, "", `#${id}`);
  // Move focus for keyboard and screen-reader users, without a second scroll.
  el.focus({ preventScroll: true });
}

/**
 * Persistent chapter navigation.
 * - Desktop: sticky sidebar listing the seven sections, scroll-spy, done ticks.
 * - Phone: a bottom bar with the current section and previous / next.
 * - Keyboard: [ and ] move to the previous / next section.
 */
export function ChapterNav({
  cls,
  slug,
  title,
  code,
  sections,
  articleId,
}: {
  cls: string;
  slug: string;
  title: string;
  /** e.g. "XI · 13" */
  code: string;
  sections: NavSection[];
  articleId: string;
}) {
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const bars = useRef<HTMLSpanElement[]>([]);
  const ready = useProgressReady();
  const done = useProgress((s) => s.chapters[chapterKey(cls, slug)]?.done);
  const doneList = ready ? (done ?? []) : [];

  // Scroll-spy: the section crossing the middle band of the viewport is active.
  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const i = els.indexOf(e.target as HTMLElement);
          if (i >= 0) {
            activeRef.current = i;
            setActive(i);
          }
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  // Reading progress through the whole chapter, drawn without re-rendering.
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const a = document.getElementById(articleId);
      if (!a) return;
      const r = a.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)));
      for (const b of bars.current) if (b) b.style.transform = `scaleX(${p})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [articleId]);

  // [ and ] jump between sections, unless the student is typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.isContentEditable || (t.tagName === "INPUT" && (t as HTMLInputElement).type !== "range") || t.tagName === "TEXTAREA") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "]") {
        e.preventDefault();
        goTo(sections[Math.min(sections.length - 1, activeRef.current + 1)].id);
      } else if (e.key === "[") {
        e.preventDefault();
        goTo(sections[Math.max(0, activeRef.current - 1)].id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sections]);

  const bar = (i: number) => (
    <span aria-hidden className="block h-px bg-rule">
      <span
        ref={(el) => {
          if (el) bars.current[i] = el;
        }}
        className="block h-full origin-left bg-accent"
        style={{ transform: "scaleX(0)" }}
      />
    </span>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <nav aria-label="Chapter sections" className="sticky top-8 hidden gap-6 lg:grid">
        <div className="grid gap-2">
          <span className="num text-micro text-faint">{code}</span>
          <span className="font-serif text-h5 leading-tight">{title}</span>
        </div>
        {bar(0)}
        <ol className="grid">
          {sections.map((s, i) => {
            const isDone = doneList.includes(s.id);
            const isActive = i === active;
            return (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    goTo(s.id);
                  }}
                  aria-current={isActive ? "location" : undefined}
                  className={`group grid grid-cols-[28px_1fr_12px] items-center gap-2 border-l py-2 pl-3 transition-colors duration-300 ${
                    isActive ? "border-accent text-fg" : "border-rule text-muted hover:border-rule-strong hover:text-fg"
                  }`}
                >
                  <span className="num text-micro text-faint">{String(i + 1).padStart(2, "0")}</span>
                  <span className="text-small">{s.label}</span>
                  <span aria-label={isDone ? "done" : undefined} className={`block h-1.5 w-1.5 ${isDone ? "bg-fg" : "border border-rule-strong"}`} />
                </a>
              </li>
            );
          })}
        </ol>
        <p className="label-caps text-faint">
          <kbd className="num normal-case">[</kbd> <kbd className="num normal-case">]</kbd> previous / next
        </p>
      </nav>

      {/* Phone bottom bar */}
      <nav aria-label="Chapter sections" className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-bg lg:hidden">
        {bar(1)}
        <div className="flex h-14 items-center justify-between gap-2 px-4">
          <button
            type="button"
            className="label-caps h-10 px-2 text-muted disabled:opacity-30"
            disabled={active === 0}
            onClick={() => goTo(sections[Math.max(0, active - 1)].id)}
            aria-label="Previous section"
          >
            Prev
          </button>
          <span className="flex items-baseline gap-2 truncate">
            <span className="num text-micro text-faint">
              {String(active + 1).padStart(2, "0")}/{String(sections.length).padStart(2, "0")}
            </span>
            <span className="truncate text-small">{sections[active]?.label}</span>
          </span>
          <button
            type="button"
            className="label-caps h-10 px-2 text-muted disabled:opacity-30"
            disabled={active === sections.length - 1}
            onClick={() => goTo(sections[Math.min(sections.length - 1, active + 1)].id)}
            aria-label="Next section"
          >
            Next
          </button>
        </div>
      </nav>
    </>
  );
}
