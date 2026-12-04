"use client";

import { useEffect, useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { SECTIONS, chapterKey, type SectionId } from "@/lib/sections";
import { sanitizeProgress } from "./sanitize";

export { SECTIONS, chapterKey, type SectionId };

type ChapterProgress = {
  done: SectionId[];
  quiz?: { score: number; total: number };
  visitedAt: number;
};

type ProgressState = {
  chapters: Record<string, ChapterProgress>;
  lastVisited: string | null;
  visit: (key: string) => void;
  complete: (key: string, section: SectionId) => void;
  recordQuiz: (key: string, score: number, total: number) => void;
  resetChapter: (key: string) => void;
};

/**
 * Saved in localStorage only: no accounts. Hydration is skipped on create
 * and run by <ProgressHydrator> after mount, so server and first client
 * render agree (both show no progress).
 */
export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      chapters: {},
      lastVisited: null,
      visit: (key) =>
        set((s) => ({
          lastVisited: key,
          chapters: {
            ...s.chapters,
            [key]: { done: s.chapters[key]?.done ?? [], quiz: s.chapters[key]?.quiz, visitedAt: Date.now() },
          },
        })),
      complete: (key, section) =>
        set((s) => {
          const cur = s.chapters[key] ?? { done: [], visitedAt: Date.now() };
          if (cur.done.includes(section)) return s;
          return { chapters: { ...s.chapters, [key]: { ...cur, done: [...cur.done, section] } } };
        }),
      recordQuiz: (key, score, total) =>
        set((s) => {
          const cur = s.chapters[key] ?? { done: [], visitedAt: Date.now() };
          const best = cur.quiz && cur.quiz.score >= score ? cur.quiz : { score, total };
          return { chapters: { ...s.chapters, [key]: { ...cur, quiz: best } } };
        }),
      resetChapter: (key) =>
        set((s) => {
          const next = { ...s.chapters };
          delete next[key];
          return { chapters: next, lastVisited: s.lastVisited === key ? null : s.lastVisited };
        }),
    }),
    {
      name: "bhautiki-progress",
      version: 1,
      skipHydration: true,
      // Saved data is untrusted (hand-edited, old or corrupt): keep only valid entries
      merge: (saved, current) => ({ ...current, ...sanitizeProgress(saved) }),
      migrate: (saved) => sanitizeProgress(saved) as unknown as ProgressState,
      partialize: (s) => ({ chapters: s.chapters, lastVisited: s.lastVisited }),
    },
  ),
);

/** Fraction 0–1 of sections completed. */
export function fractionDone(p: ChapterProgress | undefined) {
  return p ? p.done.length / SECTIONS.length : 0;
}

/** Mount once (in the root layout) to load saved progress after hydration. */
export function ProgressHydrator() {
  useEffect(() => {
    void useProgress.persist.rehydrate();
  }, []);
  return null;
}

const subscribeHydration = (cb: () => void) => useProgress.persist.onFinishHydration(cb);

/** False until saved progress has loaded; use it to avoid flashing "0 %". */
export function useProgressReady() {
  return useSyncExternalStore(
    subscribeHydration,
    () => useProgress.persist.hasHydrated(),
    () => false,
  );
}
