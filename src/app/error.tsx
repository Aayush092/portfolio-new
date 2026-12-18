"use client";

/** Shown when a page fails to load, for example while the database is out of reach. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main style={{ display: "grid", placeContent: "center", justifyItems: "start", gap: 16, boxSizing: "border-box", minHeight: "100svh", padding: 24, fontFamily: "system-ui, sans-serif", background: "#fff", color: "#111" }}>
      <h1 style={{ margin: 0, fontSize: 32, lineHeight: 1.1 }}>This page didn&apos;t load.</h1>
      <p style={{ margin: 0, maxWidth: "34em", fontSize: 18, lineHeight: 1.5 }}>Something went wrong on our side. Trying again usually fixes it.</p>
      <p style={{ display: "flex", gap: 12, margin: 0 }}>
        <button type="button" onClick={reset} style={{ padding: "12px 20px", border: 0, borderRadius: 10, background: "#111", color: "#fff", font: "inherit", fontWeight: 600, cursor: "pointer" }}>
          Try again
        </button>
        <a href="/" style={{ padding: "12px 20px", borderRadius: 10, boxShadow: "inset 0 0 0 2px #111", color: "#111", fontWeight: 600, textDecoration: "none" }}>
          Home page
        </a>
      </p>
      {error.digest && <p style={{ margin: 0, color: "#666", fontSize: 14 }}>Reference: {error.digest}</p>}
    </main>
  );
}
