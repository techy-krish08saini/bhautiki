"use client";

import { useEffect } from "react";
import { chapterKey, useProgress, useProgressReady } from "@/lib/store/progress";

/** Records that a chapter was opened (for "Continue" and the "Opened" state). */
export function VisitMarker({ cls, slug }: { cls: string; slug: string }) {
  const ready = useProgressReady();
  useEffect(() => {
    // Wait for saved progress to load, or the visit would be overwritten by it.
    if (ready) useProgress.getState().visit(chapterKey(cls, slug));
  }, [ready, cls, slug]);
  return null;
}
