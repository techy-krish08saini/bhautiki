import Link from "next/link";
import type { Chapter } from "@/content/chapters/schema";
import { SYLLABUS, formatMinutes, type ClassId, type SyllabusChapter } from "@/content/syllabus";
import { SECTIONS } from "@/lib/sections";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { MistakeNote } from "@/components/ui/MistakeNote";
import { TryIt } from "@/components/ui/TryIt";
import { RichText } from "@/components/ui/Tex";
import { ChapterGlyph } from "@/components/ui/ChapterGlyph";
import { SimLab } from "@/components/simulations/registry";
import { VisitMarker } from "@/components/chapters/VisitMarker";
import { ChapterNav } from "./ChapterNav";
import { Tracked } from "./Tracked";
import { ChapterQuiz, ConceptSequence, FormulaPanel } from "./parts";
import { SolvedExample, ToBeWritten } from "./SolvedExample";

/**
 * Every chapter page. Seven sections in a fixed order, each teaching one
 * stage: question → concept → lab → formulas → mistakes → practice → check.
 * All content comes from the chapter JSON; this file has no chapter-specific code.
 */
export function ChapterTemplate({ data, meta, cls }: { data: Chapter; meta: SyllabusChapter; cls: ClassId }) {
  const { slug } = data;
  const book = SYLLABUS[cls];
  const code = `${book.roman} · ${String(meta.n).padStart(2, "0")}`;
  const title = meta.title.split(":")[0];
  const prev = book.chapters[meta.n - 2];
  const next = book.chapters[meta.n];
  const t = (id: (typeof SECTIONS)[number]["id"]) => ({ id, cls, slug });

  return (
    <article id="chapter" className="page-x pt-12 pb-48 lg:pb-32">
      <VisitMarker cls={cls} slug={slug} />
      <div className="editorial-grid gap-y-12">
        <aside className="col-span-12 lg:col-span-3">
          <ChapterNav cls={cls} slug={slug} title={title} code={code} sections={SECTIONS.map((s) => ({ id: s.id, label: s.label }))} articleId="chapter" />
        </aside>

        <div className="col-span-12 grid min-w-0 gap-40 lg:col-span-9">
          {/* Title */}
          <header className="grid min-w-0 gap-8">
            <nav aria-label="Breadcrumb" className="label-caps flex gap-2 text-muted">
              <Link href="/chapters" className="hover:text-fg">
                Chapters
              </Link>
              <span aria-hidden>/</span>
              <Link href={`/chapters#class-${cls}`} className="hover:text-fg">
                {book.label}
              </Link>
            </nav>
            <div className="flex items-center gap-6">
              <span className="num text-small text-faint">{code}</span>
              <ChapterGlyph slug={slug} size={40} />
              <span className="num text-micro text-faint">{formatMinutes(meta.minutes)}</span>
              {data.status === "outline" && <span className="label-caps border border-rule-strong px-2 py-1 text-faint">Outline</span>}
            </div>
            <h1 className="parallax text-h1">{meta.title}</h1>
          </header>

          {/* 01 · The question */}
          <Tracked {...t("hook")}>
            <SectionHeading number={1} kicker="The question" title={data.hook.question} titleId="hook-title" />
            <div className="editorial-grid">
              <p className="col-span-12 max-w-[56ch] text-lead md:col-span-9 md:col-start-4">
                <RichText>{data.hook.body}</RichText>
              </p>
              <p className="label-caps col-span-12 mt-8 text-faint md:col-span-9 md:col-start-4">We answer it at the end of the chapter.</p>
            </div>
          </Tracked>

          {/* 02 · Concept */}
          <Tracked {...t("concept")}>
            <SectionHeading number={2} kicker="Concept" title="One idea at a time." intro={data.concept.intro} titleId="concept-title" />
            {data.concept.steps.length ? (
              <ConceptSequence sim={data.sim} steps={data.concept.steps} title={title} />
            ) : (
              <ToBeWritten what="The concept, built in steps over a 3D scene." />
            )}
          </Tracked>

          {/* 03 · Lab */}
          <Tracked {...t("lab")}>
            <SectionHeading number={3} kicker="Lab" title="Now you control it." intro={data.lab.intro} titleId="lab-title" />
            {data.sim ? <SimLab id={data.sim} /> : <ToBeWritten what="An interactive lab with at least two variables to change." />}
            {data.lab.tasks.length > 0 && (
              <div className="editorial-grid gap-y-4">
                <p className="label-caps col-span-12 text-muted md:col-span-3">Try this</p>
                <ol className="col-span-12 grid md:col-span-9">
                  {data.lab.tasks.map((task, i) => (
                    <li key={i} className="grid grid-cols-[32px_1fr] gap-4 border-t border-rule py-3">
                      <span className="num text-micro text-faint">{String(i + 1).padStart(2, "0")}</span>
                      <span>
                        <RichText>{task}</RichText>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </Tracked>

          {/* 04 · Formulas */}
          <Tracked {...t("formulas")} auto={false}>
            <SectionHeading number={4} kicker="Formulas" title="What you just saw, written down." titleId="formulas-title" />
            {data.formulas.length ? <FormulaPanel cls={cls} slug={slug} formulas={data.formulas} /> : <ToBeWritten what="Formulas, each with its derivation revealed step by step." />}
          </Tracked>

          {/* 05 · Mistakes and traps */}
          <Tracked {...t("mistakes")}>
            <SectionHeading number={5} kicker="Mistakes and exam traps" title="Where marks are lost." titleId="mistakes-title" />
            {data.mistakes.length ? (
              <div className="grid border-b border-rule">
                {data.mistakes.map((m) => (
                  <MistakeNote key={m.title} {...m} />
                ))}
              </div>
            ) : (
              <ToBeWritten what="Common mistakes and CBSE exam traps." />
            )}
          </Tracked>

          {/* 06 · Practice */}
          <Tracked {...t("practice")}>
            <SectionHeading number={6} kicker="Practice" title="One worked through, then yours." titleId="practice-title" />
            {data.solved.length || data.practice.length ? (
              <div className="grid gap-24">
                {data.solved.map((ex, i) => (
                  <SolvedExample key={i} ex={ex} index={i} />
                ))}
                {data.practice.map((p, i) => (
                  <TryIt key={i} {...p} />
                ))}
              </div>
            ) : (
              <ToBeWritten what="A solved numerical, then one to try with instant feedback." />
            )}
          </Tracked>

          {/* 07 · Quick check and summary */}
          <Tracked {...t("check")} auto={false}>
            <SectionHeading number={7} kicker="Quick check" title={data.quiz.length ? `${data.quiz.length} questions.` : "Check yourself."} titleId="check-title" />
            {data.quiz.length ? <ChapterQuiz cls={cls} slug={slug} questions={data.quiz} /> : <ToBeWritten what="Four MCQs and one numerical." />}

            <div className="editorial-grid gap-y-12 pt-16">
              <h3 className="label-caps col-span-12 font-sans text-muted md:col-span-3">In short</h3>
              <div className="col-span-12 grid gap-12 md:col-span-9">
                {data.summary.points.length ? (
                  <ol className="grid">
                    {data.summary.points.map((p, i) => (
                      <li key={i} className="grid grid-cols-[32px_1fr] gap-4 border-t border-rule py-4 text-lead">
                        <span className="num pt-1 text-micro text-faint">{String(i + 1).padStart(2, "0")}</span>
                        <span>
                          <RichText>{p}</RichText>
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <ToBeWritten what="Three to six points that sum up the chapter." />
                )}
                {data.summary.answer && (
                  <div className="grid gap-4 border-t border-fg pt-6">
                    <span className="label-caps text-accent-text">Back to the question</span>
                    <p className="font-serif text-h4 italic">{data.hook.question}</p>
                    <p className="max-w-[60ch] text-lead text-muted">
                      <RichText>{data.summary.answer}</RichText>
                    </p>
                  </div>
                )}
              </div>
            </div>
          </Tracked>

          {/* Previous / next chapter */}
          <nav aria-label="Chapter navigation" className="grid grid-cols-2 gap-6 border-t border-rule pt-6">
            {prev ? (
              <Link href={`/chapters/${cls}/${prev.slug}`} className="group grid gap-1">
                <span className="label-caps text-faint">Previous chapter</span>
                <span className="font-serif text-h5 group-hover:text-accent-text">{prev.title.split(":")[0]}</span>
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link href={`/chapters/${cls}/${next.slug}`} className="group grid justify-items-end gap-1 text-right">
                <span className="label-caps text-faint">Next chapter</span>
                <span className="font-serif text-h5 group-hover:text-accent-text">{next.title.split(":")[0]}</span>
              </Link>
            )}
          </nav>
        </div>
      </div>
    </article>
  );
}
