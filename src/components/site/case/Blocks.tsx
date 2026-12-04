import { Icon } from "@/components/Icon";
import { Media } from "@/components/site/Media";
import type { Block } from "@/lib/content/blocks";
import type { MediaDTO } from "@/lib/content/types";
import { highlight, parseLineSpec } from "@/lib/highlight";
import { inline, paragraphs } from "@/lib/inline";
import { CopyCode } from "./CaseClient";

type MediaMap = Record<string, MediaDTO>;

function embedSrc(url: string) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtube.com" || host === "m.youtube.com") {
      const id = u.searchParams.get("v");
      if (id) return { kind: "frame" as const, src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` };
    }
    if (host === "youtu.be") return { kind: "frame" as const, src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(u.pathname.slice(1))}` };
    if (host === "vimeo.com") return { kind: "frame" as const, src: `https://player.vimeo.com/video/${encodeURIComponent(u.pathname.split("/").filter(Boolean)[0] ?? "")}?dnt=1` };
    if (host === "player.vimeo.com" || host === "codesandbox.io" || host === "stackblitz.com" || host === "www.figma.com" || host === "figma.com") return { kind: "frame" as const, src: url };
    if (/\.(mp4|webm)$/i.test(u.pathname)) return { kind: "video" as const, src: url };
  } catch {}
  return null;
}

export function BlockView({ block, media }: { block: Block; media: MediaMap }) {
  switch (block.type) {
    case "paragraph":
      return (
        <>
          {paragraphs(block.text).map((p, i) => (
            <p key={`${block.id}-${i}`} className="b b-p" data-reveal="up">
              {inline(p)}
            </p>
          ))}
        </>
      );
    case "heading":
      return null;
    case "image": {
      const m = block.mediaId ? media[block.mediaId] : null;
      const cls = block.width === "full" ? "b-full" : block.width === "wide" ? "b-wide" : "b-col";
      return (
        <figure className={`b-fig ${cls}`} data-reveal="clip">
          <div className="b-frame">
            <Media media={m} sizes={block.width === "column" ? "(min-width: 960px) 60vw, 100vw" : "100vw"} />
          </div>
          {block.caption && <figcaption className="b-cap">{inline(block.caption)}</figcaption>}
        </figure>
      );
    }
    case "gallery":
      return (
        <div className={`b-gallery b-gallery--${block.layout} b-wide`} data-reveal="rows">
          {block.items.map((it, i) => (
            <figure key={it.id} style={{ "--ri": i } as React.CSSProperties}>
              <div className="b-frame">
                <Media media={it.mediaId ? media[it.mediaId] : null} sizes="(min-width: 960px) 50vw, 100vw" />
              </div>
              {it.caption && <figcaption className="b-cap">{inline(it.caption)}</figcaption>}
            </figure>
          ))}
        </div>
      );
    case "quote":
      return (
        <blockquote className="b-quote b-wide" data-reveal="up">
          <p>{block.text}</p>
          {(block.author || block.role) && (
            <footer>
              {block.author && <strong>{block.author}</strong>}
              {block.author && block.role ? ", " : ""}
              {block.role}
            </footer>
          )}
        </blockquote>
      );
    case "code": {
      const lines = highlight(block.code.replace(/\s+$/, ""), block.language);
      const hot = parseLineSpec(block.highlight);
      return (
        <figure className="b-code b-col" data-reveal="up" aria-label={block.filename ? `Code: ${block.filename}` : "Code sample"}>
          <div className="b-code-bar">
            <span>{block.filename || block.language}</span>
            <CopyCode code={block.code} />
          </div>
          <pre>
            <code>
              {lines.map((line, i) => (
                <span key={i} className={`ln ${hot.has(i + 1) ? "hot" : ""}`}>
                  <span className="no">{i + 1}</span>
                  {line.map((t, j) => (t.t === "plain" ? <span key={j}>{t.v}</span> : <span key={j} className={`tk-${t.t}`}>{t.v}</span>))}
                </span>
              ))}
            </code>
          </pre>
        </figure>
      );
    }
    case "flow": {
      const n = block.nodes.length;
      const b = block.branch && block.branch.from < n ? block.branch : null;
      const label = block.nodes.map((x) => x.title).join(", then ") + (b ? `. ${b.label}: ${b.title}.` : ".");
      return (
        <figure className="b-col" data-reveal="up">
          <div className="b-flow" role="img" aria-label={`Diagram: ${label}`}>
            <div className="flow-row">
              {block.nodes.map((node, i) => (
                <FlowCell key={node.id} last={i === n - 1}>
                  <div className={`flow-node ${node.highlight ? "is-hot" : ""}`}>
                    <strong>{node.title}</strong>
                    {node.note && <span>{node.note}</span>}
                  </div>
                </FlowCell>
              ))}
            </div>
            {b && (
              <>
                <div className="flow-row">
                  {block.nodes.map((node, i) => (
                    <FlowCell key={node.id} last={i === n - 1} ghostEdge>
                      {i === b.from ? <div className="flow-down">{b.label}</div> : <div className="flow-node is-ghost" />}
                    </FlowCell>
                  ))}
                </div>
                <div className="flow-row">
                  {block.nodes.map((node, i) => (
                    <FlowCell key={node.id} last={i === n - 1} ghostEdge>
                      {i === b.from ? (
                        <div className="flow-node">
                          <strong>{b.title}</strong>
                          {b.note && <span>{b.note}</span>}
                        </div>
                      ) : (
                        <div className="flow-node is-ghost" />
                      )}
                    </FlowCell>
                  ))}
                </div>
              </>
            )}
          </div>
          {block.caption && <figcaption className="b-cap">{inline(block.caption)}</figcaption>}
        </figure>
      );
    }
    case "facts":
      return (
        <dl className="b-facts b-col" data-reveal="rows">
          {block.items.map((f, i) => (
            <div key={f.id} style={{ "--ri": i } as React.CSSProperties}>
              <dt>{f.value}</dt>
              <dd>{f.label}</dd>
            </div>
          ))}
        </dl>
      );
    case "callout":
      return (
        <aside className={`b b-callout b-callout--${block.tone}`} data-reveal="up">
          <Icon name="info" size={18} />
          <div>{inline(block.text)}</div>
        </aside>
      );
    case "embed": {
      const e = embedSrc(block.url);
      if (!e) return null;
      const ratio = block.ratio.replace(":", " / ");
      return (
        <figure className="b-wide" data-reveal="up">
          <div className="b-embed" style={{ aspectRatio: ratio }}>
            {e.kind === "frame" ? (
              <iframe src={e.src} title={block.caption || "Embedded media"} loading="lazy" allow="fullscreen; picture-in-picture" sandbox="allow-scripts allow-same-origin allow-popups allow-presentation" />
            ) : (
              <video src={e.src} controls playsInline preload="metadata" />
            )}
          </div>
          {block.caption && <figcaption className="b-cap">{inline(block.caption)}</figcaption>}
        </figure>
      );
    }
    case "divider":
      return <hr className="b-hr" data-reveal="line" />;
  }
}

function FlowCell({ children, last, ghostEdge }: { children: React.ReactNode; last: boolean; ghostEdge?: boolean }) {
  return (
    <>
      <div className="flow-cell">{children}</div>
      {!last && <div className={`flow-edge ${ghostEdge ? "is-ghost" : ""}`} aria-hidden="true" />}
    </>
  );
}
