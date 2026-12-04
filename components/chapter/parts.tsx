"use client";

import { useState } from "react";
import { PinnedScene } from "@/components/scenes/PinnedScene";
import { SimConcept } from "@/components/simulations/registry";
import { FormulaCard } from "@/components/ui/FormulaCard";
import { Derivation } from "@/components/ui/Derivation";
import { QuickCheck, type Question } from "@/components/ui/QuickCheck";
import { Button } from "@/components/ui/Button";
import { RichText } from "@/components/ui/Tex";
import { chapterKey, useProgress, useProgressReady } from "@/lib/store/progress";
import type { Chapter } from "@/content/chapters/schema";
import { SeenMarker } from "./Tracked";

/**
 * The concept sequence: text steps scroll past a pinned 3D scene. Each step
 * sets the scene's state from the chapter JSON. Without a simulation the
 * steps are shown as a numbered list.
 */
export function ConceptSequence({ sim, steps, title }: { sim: string | null; steps: Chapter["concept"]["steps"]; title: string }) {
  const content = steps.map((s) => ({
    id: s.id,
    content: (
      <div className="grid gap-4">
        <h3 className="text-h3">{s.title}</h3>
        <p className="max-w-[44ch] text-lead text-muted">
          <RichText>{s.body}</RichText>
        </p>
      </div>
    ),
  }));
  if (!sim) {
    return (
      <ol className="grid">
        {content.map((c, i) => (
          <li key={c.id} className="grid gap-4 border-t border-rule py-8 md:grid-cols-[64px_1fr]">
            <span className="num text-micro text-faint">
              {String(i + 1).padStart(2, "0")} / {String(steps.length).padStart(2, "0")}
            </span>
            {c.content}
          </li>
        ))}
      </ol>
    );
  }
  return (
    <PinnedScene
      label={`${title}: the idea in ${steps.length} steps`}
      steps={content}
      scene={(scroll, active) => <SimConcept id={sim} steps={steps} active={active} scroll={scroll} />}
    />
  );
}

/**
 * Formulas stay hidden until the student has used the lab, so each one
 * arrives as a description of something already seen. They can open them
 * early (for revision).
 */
export function FormulaPanel({ cls, slug, formulas }: { cls: string; slug: string; formulas: Chapter["formulas"] }) {
  const ready = useProgressReady();
  const labDone = useProgress((s) => s.chapters[chapterKey(cls, slug)]?.done.includes("lab"));
  const [forced, setForced] = useState(false);
  const open = forced || (ready && labDone);

  if (!open) {
    return (
      <div className="grid gap-6 border-t border-fg pt-6">
        <p className="max-w-[52ch] text-lead text-muted">
          These open after the lab. Use it first, and each formula will describe something you have already watched happen.
        </p>
        <ol className="grid border-b border-rule sm:grid-cols-2">
          {formulas.map((f, i) => (
            <li key={f.name} className="flex items-baseline gap-4 border-t border-rule py-3 text-faint">
              <span className="num text-micro">{String(i + 1).padStart(2, "0")}</span>
              <span>{f.name}</span>
            </li>
          ))}
        </ol>
        <Button className="justify-self-start" onClick={() => setForced(true)}>
          Show formulas now
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-16">
      {formulas.map((f) => (
        <div key={f.name} className="editorial-grid gap-y-8">
          <div className={`col-span-12 ${f.derivation ? "xl:col-span-5" : "xl:col-span-8"}`}>
            <FormulaCard name={f.name} tex={f.tex} note={f.note} />
          </div>
          {f.derivation && (
            <div className="col-span-12 border-t border-rule pt-6 xl:col-span-7 xl:border-t-0 xl:pt-6">
              <Derivation title={f.derivation.title} steps={f.derivation.steps} />
            </div>
          )}
        </div>
      ))}
      <SeenMarker id="formulas" cls={cls} slug={slug} />
    </div>
  );
}

/** The quick check. Finishing it completes the section and saves the best score. */
export function ChapterQuiz({ cls, slug, questions }: { cls: string; slug: string; questions: Question[] }) {
  return (
    <QuickCheck
      questions={questions}
      onComplete={(score, total) => {
        const key = chapterKey(cls, slug);
        const s = useProgress.getState();
        s.recordQuiz(key, score, total);
        s.complete(key, "check");
      }}
    />
  );
}
