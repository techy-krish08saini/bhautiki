import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CLASS_IDS, SYLLABUS, findChapter, formatMinutes } from "@/content/syllabus";
import { SECTIONS } from "@/lib/sections";
import { ChapterGlyph } from "@/components/ui/ChapterGlyph";
import { VisitMarker } from "@/components/chapters/VisitMarker";
import { ChapterTemplate } from "@/components/chapter/ChapterTemplate";
import { loadChapter } from "@/content/chapters/load";

export function generateStaticParams() {
  return CLASS_IDS.flatMap((cls) => SYLLABUS[cls].chapters.map((c) => ({ cls, slug: c.slug })));
}

export async function generateMetadata(props: PageProps<"/chapters/[cls]/[slug]">): Promise<Metadata> {
  const { cls, slug } = await props.params;
  const found = findChapter(cls, slug);
  return found ? { title: found.chapter.title.split(":")[0], description: found.chapter.hook } : {};
}

/**
 * The URL decides which chapter to show, so it is read inside <Suspense>:
 * the shared shell (and its skeleton) can be prefetched for every chapter link.
 */
export default function ChapterPage(props: PageProps<"/chapters/[cls]/[slug]">) {
  return (
    <Suspense fallback={<ChapterSkeleton />}>
      <Chapter params={props.params} />
    </Suspense>
  );
}

function ChapterSkeleton() {
  return (
    <div className="page-x editorial-grid gap-y-8 pt-16 pb-32" aria-busy="true" aria-label="Loading chapter">
      <div className="col-span-12 h-3 w-32 bg-rule lg:col-span-3" />
      <div className="col-span-12 grid gap-6 lg:col-span-9">
        <div className="h-4 w-40 bg-rule" />
        <div className="h-16 w-3/4 bg-rule" />
        <div className="h-6 w-1/2 bg-rule" />
      </div>
    </div>
  );
}

/** Renders the chapter from content/chapters/<cls>/<slug>.json, or a placeholder if there is none yet. */
async function Chapter({ params }: { params: PageProps<"/chapters/[cls]/[slug]">["params"] }) {
  const { cls, slug } = await params;
  const found = findChapter(cls, slug);
  if (!found) notFound();
  const { chapter } = found;
  const data = await loadChapter(found.cls, slug);
  if (data) return <ChapterTemplate data={data} meta={chapter} cls={found.cls} />;

  // No chapter file yet: show where it sits in the book and what it will contain.
  const list = SYLLABUS[found.cls].chapters;
  const prev = list[chapter.n - 2];
  const next = list[chapter.n];

  return (
    <article className="page-x grid gap-24 pt-16 pb-32">
      <VisitMarker cls={found.cls} slug={slug} />
      <header className="editorial-grid gap-y-8">
        <nav aria-label="Breadcrumb" className="label-caps col-span-12 flex gap-2 text-muted lg:col-span-3">
          <Link href="/chapters" className="hover:text-fg">
            Chapters
          </Link>
          <span aria-hidden>/</span>
          <Link href={`/chapters#class-${found.cls}`} className="hover:text-fg">
            {SYLLABUS[found.cls].label}
          </Link>
        </nav>
        <div className="col-span-12 grid gap-8 lg:col-span-9">
          <div className="flex items-center gap-6">
            <span className="num text-small text-faint">
              {SYLLABUS[found.cls].roman} · {String(chapter.n).padStart(2, "0")}
            </span>
            <ChapterGlyph slug={slug} size={40} />
            <span className="num text-micro text-faint">{formatMinutes(chapter.minutes)}</span>
          </div>
          <h1 className="text-h1">{chapter.title}</h1>
          <p className="max-w-[40ch] font-serif text-h4 text-muted italic">{chapter.hook}</p>
        </div>
      </header>

      <section className="editorial-grid gap-y-6 border-t border-fg pt-6">
        <p className="label-caps col-span-12 text-muted lg:col-span-3">In this chapter</p>
        <div className="col-span-12 grid gap-6 lg:col-span-9">
          <ol className="grid border-b border-rule sm:grid-cols-2">
            {SECTIONS.map((s, i) => (
              <li key={s.id} className="flex items-baseline gap-4 border-t border-rule py-3">
                <span className="num text-micro text-faint">§ {String(i + 1).padStart(2, "0")}</span>
                <span>{s.label}</span>
              </li>
            ))}
          </ol>
          <p className="max-w-[56ch] text-small text-muted">
            This chapter page is still being written. The sections above are what it will contain.
          </p>
        </div>
      </section>

      <nav aria-label="Chapter navigation" className="grid grid-cols-2 gap-6 border-t border-rule pt-6">
        {prev ? (
          <Link href={`/chapters/${found.cls}/${prev.slug}`} className="group grid gap-1">
            <span className="label-caps text-faint">Previous</span>
            <span className="font-serif text-h5 group-hover:text-accent-text">{prev.title.split(":")[0]}</span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={`/chapters/${found.cls}/${next.slug}`} className="group grid justify-items-end gap-1 text-right">
            <span className="label-caps text-faint">Next</span>
            <span className="font-serif text-h5 group-hover:text-accent-text">{next.title.split(":")[0]}</span>
          </Link>
        )}
      </nav>
    </article>
  );
}
