import "server-only";
import type { Block } from "./blocks";
import type { MediaDTO } from "./types";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The same small Markdown subset as lib/inline, as escaped HTML. */
function inlineHtml(text: string, base = "") {
  return esc(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(])_([^_]+)_/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\(((?:https?:|mailto:|\/)[^)\s]*)\)/g, (_m, label: string, href: string) => `<a href="${href.startsWith("/") ? base + href : href}">${label}</a>`);
}

/** Renders note blocks as plain HTML for feed readers. Absolute URLs, no scripts, no styles. */
export function blocksToHtml(blocks: Block[], media: Record<string, MediaDTO>, base: string) {
  const abs = (u: string) => (u.startsWith("http") ? u : `${base}${u}`);
  const img = (id: string | null | undefined, caption = "") => {
    const m = id ? media[id] : null;
    if (!m || !m.mimeType.startsWith("image/")) return "";
    return `<figure><img src="${esc(abs(m.url))}" alt="${esc(m.alt)}"${m.width ? ` width="${m.width}" height="${m.height}"` : ""}/>${caption ? `<figcaption>${inlineHtml(caption, base)}</figcaption>` : ""}</figure>`;
  };
  return blocks
    .map((b) => {
      switch (b.type) {
        case "paragraph":
          return b.text
            .split(/\n\s*\n/)
            .map((p) => p.trim())
            .filter(Boolean)
            .map((p) => `<p>${inlineHtml(p, base)}</p>`)
            .join("");
        case "heading":
          return `<h2>${esc(b.text)}</h2>`;
        case "image":
          return img(b.mediaId, b.caption);
        case "gallery":
          return b.items.map((it) => img(it.mediaId, it.caption)).join("");
        case "quote":
          return `<blockquote><p>${inlineHtml(b.text, base)}</p>${b.author ? `<p>— ${esc(b.author)}${b.role ? `, ${esc(b.role)}` : ""}</p>` : ""}</blockquote>`;
        case "code":
          return `<pre><code>${esc(b.code)}</code></pre>`;
        case "callout":
          return `<p><strong>Note:</strong> ${inlineHtml(b.text, base)}</p>`;
        case "facts":
          return `<ul>${b.items.map((f) => `<li><strong>${esc(f.value)}</strong> ${esc(f.label)}</li>`).join("")}</ul>`;
        case "embed":
          return `<p><a href="${esc(b.url)}">${esc(b.caption || b.url)}</a></p>`;
        case "flow":
          return `<p>${b.nodes.map((n) => esc(n.title)).join(" → ")}</p>`;
        case "divider":
          return "<hr/>";
        default:
          return "";
      }
    })
    .join("\n");
}

export function xmlEscape(s: string) {
  return esc(s).replace(/'/g, "&apos;");
}
