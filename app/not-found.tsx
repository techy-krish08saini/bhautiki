import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page-x editorial-grid min-h-[60svh] content-center gap-y-8 py-24">
      <p className="label-caps col-span-12 text-muted lg:col-span-3">
        <span className="num normal-case text-fg">404</span>
      </p>
      <div className="col-span-12 grid gap-6 lg:col-span-9">
        <h1 className="text-h2">There is no page here.</h1>
        <p className="max-w-[48ch] text-lead text-muted">The link may be old, or the address mistyped. Every chapter is listed in the index.</p>
        <Link href="/chapters" className="label-caps flex h-10 w-fit items-center bg-fg px-4 text-bg transition-colors hover:bg-accent hover:text-paper">
          Open the chapter index
        </Link>
      </div>
    </div>
  );
}
