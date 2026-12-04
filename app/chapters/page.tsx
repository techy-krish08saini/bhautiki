import type { Metadata } from "next";
import Link from "next/link";
import { ClassSection } from "@/components/chapters/ChapterList";
import { ContinueLink } from "@/components/chapters/Progress";
import { CLASS_IDS, SYLLABUS } from "@/content/syllabus";
import { chapterStatuses } from "@/content/chapters/load";

export const metadata: Metadata = {
  title: "Chapters",
  description: "All 28 NCERT physics chapters for CBSE Class 11 and 12, each taught through a 3D scene and a lab.",
};

export default async function ChaptersPage() {
  const statuses = await chapterStatuses();
  return (
    <div className="page-x grid gap-24 pt-16 pb-32">
      <header className="editorial-grid gap-y-8">
        <p className="label-caps col-span-12 text-muted lg:col-span-3">Index · NCERT order</p>
        <div className="col-span-12 grid gap-8 lg:col-span-9">
          <h1 className="parallax text-h1">Chapters</h1>
          <p className="max-w-[52ch] text-lead text-muted">
            Twenty-eight chapters, in the order of your textbook. Each one opens with a question, builds the idea in a 3D
            scene, and ends with a check.
          </p>
          <div className="flex flex-wrap items-baseline gap-x-12 gap-y-6">
            <nav aria-label="Jump to class" className="flex gap-6">
              {CLASS_IDS.map((id) => (
                <Link
                  key={id}
                  href={`#class-${id}`}
                  className="label-caps border-b border-rule-strong pb-1 text-muted transition-colors hover:border-fg hover:text-fg"
                >
                  {SYLLABUS[id].label}
                </Link>
              ))}
            </nav>
            <ContinueLink />
          </div>
        </div>
      </header>
      {CLASS_IDS.map((id) => (
        <ClassSection key={id} cls={id} statuses={statuses} />
      ))}
    </div>
  );
}
