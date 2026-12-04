"use client";

import Link from "next/link";
import { SECTIONS, chapterKey, fractionDone, useProgress, useProgressReady } from "@/lib/store/progress";
import { SYLLABUS, type ClassId } from "@/content/syllabus";

/** Seven ticks, one per chapter section. Filled ticks are done. */
export function ChapterProgress({ cls, slug }: { cls: ClassId; slug: string }) {
  const key = chapterKey(cls, slug);
  const p = useProgress((s) => s.chapters[key]);
  const ready = useProgressReady();
  const done = ready ? (p?.done ?? []) : [];
  const n = done.length;
  const complete = n === SECTIONS.length;
  const label = !ready ? "" : complete ? "Done" : n ? `${n} of ${SECTIONS.length}` : p ? "Opened" : "Not started";
  return (
    <div className="grid gap-2">
      <div className="flex gap-[3px]" role="img" aria-label={`Progress: ${n} of ${SECTIONS.length} sections done`}>
        {SECTIONS.map((s) => (
          <span
            key={s.id}
            className={`h-[3px] flex-1 transition-colors duration-500 ${
              done.includes(s.id) ? (complete ? "bg-accent" : "bg-fg") : "bg-rule-strong/60"
            }`}
          />
        ))}
      </div>
      <span className={`num min-h-4 text-micro ${complete ? "text-accent-text" : "text-faint"}`}>
        {label}
        {ready && p?.quiz && (
          <span className="ml-2 text-muted">
            · {p.quiz.score}/{p.quiz.total}
          </span>
        )}
      </span>
    </div>
  );
}

/** Totals for one class: chapters started, sections done. */
export function ClassProgress({ cls }: { cls: ClassId }) {
  const chapters = SYLLABUS[cls].chapters;
  const all = useProgress((s) => s.chapters);
  const ready = useProgressReady();
  const keys = chapters.map((c) => chapterKey(cls, c.slug));
  const started = ready ? keys.filter((k) => all[k]).length : 0;
  const sum = ready ? keys.reduce((a, k) => a + fractionDone(all[k]), 0) : 0;
  const pct = Math.round((sum / chapters.length) * 100);
  return (
    <dl className="grid grid-cols-2 gap-px border-y border-rule">
      <div className="grid gap-1 py-3">
        <dt className="label-caps text-faint">Started</dt>
        <dd className="num text-body">
          {started}
          <span className="text-faint">/{chapters.length}</span>
        </dd>
      </div>
      <div className="grid gap-1 py-3">
        <dt className="label-caps text-faint">Complete</dt>
        <dd className="num text-body">
          {pct}
          <span className="text-faint">%</span>
        </dd>
      </div>
    </dl>
  );
}

/** "Continue: Motion in a Plane" when the student has opened a chapter before. */
export function ContinueLink() {
  const last = useProgress((s) => s.lastVisited);
  const ready = useProgressReady();
  if (!ready || !last) return null;
  const [cls, slug] = last.split("/") as [ClassId, string];
  const ch = SYLLABUS[cls]?.chapters.find((c) => c.slug === slug);
  if (!ch) return null;
  return (
    <Link
      href={`/chapters/${cls}/${slug}`}
      className="group flex w-fit items-baseline gap-4 border-b border-fg pb-1 transition-colors hover:border-accent"
    >
      <span className="label-caps text-muted">Continue</span>
      <span className="font-serif text-h5 transition-colors group-hover:text-accent-text">{ch.title.split(":")[0]}</span>
      <span className="num text-micro text-faint">
        {SYLLABUS[cls].roman}·{String(ch.n).padStart(2, "0")}
      </span>
    </Link>
  );
}
