import { NextResponse, type NextRequest } from "next/server";
import { findChapter } from "@/content/syllabus";

/**
 * Chapter pages read their URL inside <Suspense> (Cache Components), so a
 * notFound() there would stream with status 200. Unknown chapter URLs are
 * caught here instead and get a real 404.
 */
export function proxy(request: NextRequest) {
  const [, , cls, slug] = request.nextUrl.pathname.split("/");
  if (cls && slug && !findChapter(cls, slug)) {
    // No route matches this path, so Next renders app/not-found with status 404.
    return NextResponse.rewrite(new URL("/__no-such-chapter", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: "/chapters/:cls/:slug",
};
