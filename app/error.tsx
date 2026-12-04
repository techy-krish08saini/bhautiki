"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Shown when a page crashes while rendering. No error details reach the visitor. */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("[bhautiki] page error", error);
  }, [error]);

  return (
    <div className="page-x editorial-grid min-h-[60svh] content-center gap-y-8 py-24">
      <p className="label-caps col-span-12 text-muted lg:col-span-3">
        <span className="normal-case text-fg">Error</span>
      </p>
      <div className="col-span-12 grid gap-6 lg:col-span-9">
        <h1 className="text-h2">Something went wrong on this page.</h1>
        <p className="max-w-[48ch] text-lead text-muted">
          It may be a temporary glitch. Try again, or go back to the chapter index. Your saved progress is safe.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => retry()}
            className="label-caps flex h-10 w-fit items-center bg-fg px-4 text-bg transition-colors hover:bg-accent hover:text-paper"
          >
            Try again
          </button>
          <Link href="/chapters" className="label-caps flex h-10 w-fit items-center border border-rule px-4 text-fg hover:border-fg">
            Open the chapter index
          </Link>
        </div>
      </div>
    </div>
  );
}
