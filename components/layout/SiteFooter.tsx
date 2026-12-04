import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="page-x border-t border-rule py-12">
      <div className="editorial-grid gap-y-6">
        <p className="col-span-12 font-serif text-h5 italic md:col-span-3">Bhautiki</p>
        <p className="col-span-12 max-w-[48ch] text-small text-muted md:col-span-6">
          Physics for CBSE Class 11 and 12, following the current NCERT textbooks. Every simulation is computed from the
          formula it teaches.
        </p>
        <nav aria-label="Footer" className="col-span-12 flex gap-8 md:col-span-3 md:justify-end">
          <Link href="/chapters" className="label-caps text-muted hover:text-fg">
            Chapters
          </Link>
          <Link href="/kit" className="label-caps text-muted hover:text-fg">
            Design kit
          </Link>
          {/* A full page load on purpose, so the intro starts fresh */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/?intro" className="label-caps text-muted hover:text-fg">
            Replay the intro
          </a>
        </nav>
      </div>
    </footer>
  );
}
