import type { CSSProperties } from "react";

/** Splits a line into words so each can rise out of a mask when it scrolls into view. */
export function Words({ text, start = 0 }: { text: string; start?: number }) {
  let i = start;
  return (
    <>
      {text.split(/(\s+)/).map((w, k) =>
        /^\s+$/.test(w) || !w ? (
          " "
        ) : (
          <span key={k} className="rw">
            <span className="rw-in" style={{ "--i": i++ } as CSSProperties}>
              {w}
            </span>
          </span>
        ),
      )}
    </>
  );
}

/**
 * Link text whose letters roll up to reveal a copy of themselves on hover. The visible letters are
 * drawn with CSS generated content, so copying the text, screen readers and search engines all
 * get the plain words once, from the visually hidden copy.
 */
export function Roll({ text }: { text: string }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span className="roll" aria-hidden="true">
        {Array.from(text).map((c, i) => (
          <span key={i} className={c === " " ? "rl rl-sp" : "rl"} data-c={c} style={{ "--i": i } as CSSProperties} />
        ))}
      </span>
    </>
  );
}
