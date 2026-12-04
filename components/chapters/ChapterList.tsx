import Link from "next/link";
import { SYLLABUS, formatMinutes, type ClassId } from "@/content/syllabus";
import { ChapterGlyph } from "@/components/ui/ChapterGlyph";
import { ChapterProgress, ClassProgress } from "./Progress";
import type { ChapterStatus } from "@/content/chapters/load";

const ROW_COLS = "md:grid-cols-[48px_56px_minmax(0,1fr)_88px_120px]";

function ChapterRow({ cls, ch, status }: { cls: ClassId; ch: (typeof SYLLABUS)["11"]["chapters"][number]; status?: ChapterStatus }) {
  const tag = status === "outline" ? "Outline" : status === "no-lab" ? "Lab coming" : null;
  const [title, subtitle] = ch.title.split(": ");
  return (
    <li>
      <Link
        href={`/chapters/${cls}/${ch.slug}`}
        className={`group grid grid-cols-[40px_48px_minmax(0,1fr)] items-start gap-x-4 gap-y-3 border-t border-rule px-2 py-6 transition-colors duration-300 hover:bg-surface focus-visible:bg-surface md:items-center md:gap-x-6 ${ROW_COLS}`}
      >
        <span className="num pt-1 text-small text-faint md:pt-0">{String(ch.n).padStart(2, "0")}</span>
        <ChapterGlyph slug={ch.slug} className="text-fg transition-transform duration-500 ease-out-3 group-hover:-translate-y-0.5" />
        <span className="grid gap-1">
          <span className="font-serif text-h5 leading-tight transition-colors duration-300 group-hover:text-accent-text">
            {title}
            {subtitle && <span className="text-muted">: {subtitle}</span>}
            {tag && <span className="label-caps ml-3 inline-block translate-y-[-2px] border border-rule-strong px-1.5 py-0.5 align-middle font-sans text-faint">{tag}</span>}
          </span>
          <span className="max-w-[60ch] text-small text-muted">{ch.hook}</span>
        </span>
        <span className="num col-start-3 text-micro text-muted md:col-start-auto md:text-right">
          {formatMinutes(ch.minutes)}
        </span>
        <span className="col-start-3 md:col-start-auto">
          <ChapterProgress cls={cls} slug={ch.slug} />
        </span>
      </Link>
    </li>
  );
}

/** One class: a sticky column with the numeral and totals, then the chapters by book part. */
export function ClassSection({ cls, statuses }: { cls: ClassId; statuses: Record<string, ChapterStatus> }) {
  const c = SYLLABUS[cls];
  const total = c.chapters.reduce((a, ch) => a + ch.minutes, 0);
  const parts = (["I", "II"] as const).map((part) => ({ part, chapters: c.chapters.filter((ch) => ch.part === part) }));
  return (
    <section id={`class-${cls}`} aria-labelledby={`class-${cls}-title`} className="editorial-grid scroll-mt-8 gap-y-8 border-t border-fg pt-6">
      <header className="col-span-12 lg:col-span-3">
        <div className="grid gap-6 lg:sticky lg:top-8">
          <p className="label-caps flex gap-4 text-muted">
            <span className="num normal-case text-fg">§ {cls === "11" ? "01" : "02"}</span>
            NCERT · 2 parts
          </p>
          <h2 id={`class-${cls}-title`} className="flex items-baseline gap-4">
            <span className="font-serif text-[clamp(4rem,2.5rem+5vw,7rem)] leading-[0.8] tracking-[-0.04em]">{c.roman}</span>
            <span className="label-caps text-muted">{c.label}</span>
          </h2>
          <ClassProgress cls={cls} />
          <p className="num text-micro text-faint">
            {c.chapters.length} chapters · about {Math.round(total / 60)} hours
          </p>
        </div>
      </header>
      <div className="col-span-12 grid gap-12 lg:col-span-9">
        {parts.map(({ part, chapters }) => (
          <div key={part}>
            <div className={`label-caps hidden gap-x-6 px-2 pb-2 text-faint md:grid ${ROW_COLS}`} aria-hidden>
              <span>No.</span>
              <span />
              <span>Part {part}</span>
              <span className="text-right">Time</span>
              <span>Progress</span>
            </div>
            <p className="label-caps px-2 pb-2 text-faint md:hidden">Part {part}</p>
            <ol className="border-b border-rule">
              {chapters.map((ch) => (
                <ChapterRow key={ch.slug} cls={cls} ch={ch} status={statuses[`${cls}/${ch.slug}`]} />
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
