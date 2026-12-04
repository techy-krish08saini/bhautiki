"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * On the landing page the header floats over the ink plate, so it uses plate
 * colours in both themes. Everywhere else it sits on the page.
 */
export function SiteHeader() {
  const onPlate = usePathname() === "/";
  const link = onPlate ? "text-plate-muted hover:text-plate-fg" : "text-muted hover:text-fg";
  return (
    <header
      className={`page-x z-40 flex h-16 items-center justify-between border-b ${
        onPlate ? "absolute inset-x-0 top-0 border-plate-rule text-plate-fg" : "relative border-rule"
      }`}
    >
      <Link href="/" className="flex items-baseline gap-3">
        <span className="font-serif text-h5 italic leading-none">Bhautiki</span>
        <span className={`label-caps hidden sm:inline ${onPlate ? "text-plate-muted" : "text-faint"}`}>
          CBSE Physics · XI &amp; XII
        </span>
      </Link>
      <nav aria-label="Primary" className="flex items-center gap-8">
        <Link href="/chapters" className={`label-caps transition-colors ${link}`}>
          Chapters
        </Link>
        <Link href="/kit" className={`label-caps transition-colors ${link}`}>
          Kit
        </Link>
      </nav>
    </header>
  );
}
