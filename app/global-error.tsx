"use client";

/**
 * Last line of defence: replaces the whole document if the root layout itself
 * crashes. Global styles are not loaded here, so it is styled inline.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100svh",
          display: "grid",
          placeItems: "center",
          background: "#03050B",
          color: "#E8EDF5",
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
          padding: 24,
        }}
      >
        <title>Something went wrong · Bhautiki</title>
        <div style={{ display: "grid", gap: 16, maxWidth: 420 }}>
          <h1 style={{ fontSize: 28, fontWeight: 500, margin: 0 }}>Something went wrong.</h1>
          <p style={{ opacity: 0.7, margin: 0 }}>Bhautiki hit an unexpected error. Your saved progress is safe.</p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
            <button
              type="button"
              onClick={() => retry()}
              style={{ background: "#E8EDF5", color: "#03050B", border: 0, padding: "10px 16px", cursor: "pointer", letterSpacing: "0.1em", textTransform: "uppercase", fontSize: 12 }}
            >
              Try again
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full reload is the point here */}
            <a href="/" style={{ color: "#E8EDF5", border: "1px solid #3A78A8", padding: "10px 16px", textDecoration: "none", letterSpacing: "0.1em", textTransform: "uppercase", fontSize: 12 }}>
              Home
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
