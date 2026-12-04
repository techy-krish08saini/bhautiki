import Link from "next/link";
import { SYLLABUS, type ClassId } from "@/content/syllabus";

function ClassCard({ id, className, listClass = "sm:grid-cols-2" }: { id: ClassId; className: string; listClass?: string }) {
  const c = SYLLABUS[id];
  const first = c.chapters[0].title;
  const last = c.chapters[c.chapters.length - 1].title.split(":")[0];
  return (
    <Link
      href={`/chapters#class-${id}`}
      className={`group grid content-start gap-8 border-t border-fg pt-6 ${className}`}
      aria-label={`${c.label}: ${c.chapters.length} chapters, from ${first} to ${last}`}
    >
      <div className="flex items-baseline justify-between gap-4">
        <span className="label-caps text-muted">{c.label}</span>
        <span className="num text-micro text-faint">{c.chapters.length} chapters</span>
      </div>
      <span className="parallax font-serif text-[clamp(5rem,3rem+9vw,11rem)] leading-[0.8] tracking-[-0.04em] transition-colors duration-500 ease-out-3 group-hover:text-accent-text">
        {c.roman}
      </span>
      <p className="max-w-[36ch] text-lead text-muted">
        From {first} to {last}.
      </p>
      <ol className={`grid gap-x-8 ${listClass}`} aria-hidden>
        {c.chapters.map((ch) => (
          <li key={ch.slug} className="flex items-baseline gap-3 border-t border-rule py-2 text-small">
            <span className="num w-5 shrink-0 text-micro text-faint">{String(ch.n).padStart(2, "0")}</span>
            <span className="truncate">{ch.title.split(":")[0]}</span>
          </li>
        ))}
      </ol>
      <span className="label-caps flex items-center gap-3 text-fg">
        Open {c.label}
        <span aria-hidden className="block h-px w-8 bg-fg transition-all duration-500 ease-out-3 group-hover:w-16 group-hover:bg-accent" />
      </span>
    </Link>
  );
}

/** The end of the landing page: pick a class. Asymmetric on purpose. */
export function ClassChoice() {
  return (
    <section id="choose" aria-labelledby="choose-title" className="page-x scroll-mt-8 py-32">
      <div className="editorial-grid gap-y-16">
        <header className="col-span-12 grid content-start gap-4 lg:col-span-3">
          <p className="label-caps flex gap-4 text-muted">
            <span className="num normal-case text-fg">§ 05</span> Choose
          </p>
          <h2 id="choose-title" className="text-h3">
            Which class are you in?
          </h2>
          <p className="max-w-[32ch] text-small text-muted">
            Both follow the current NCERT books. Your progress is saved on this device.
          </p>
        </header>
        <ClassCard id="11" className="col-span-12 md:col-span-6 lg:col-span-5" listClass="sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2" />
        <ClassCard id="12" className="col-span-12 md:col-span-6 lg:col-span-4" listClass="sm:grid-cols-2 md:grid-cols-1" />
      </div>
    </section>
  );
}
