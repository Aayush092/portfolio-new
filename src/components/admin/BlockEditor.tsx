"use client";

import { Icon, type IconName } from "@/components/Icon";
import type { Block, BlockType } from "@/lib/content/blocks";
import { blockId, newBlock } from "@/lib/content/new-block";
import type { MediaDTO } from "@/lib/content/types";
import { AltWarning, MediaPicker } from "./media";
import { SortableList } from "./Sortable";
import { Button, Field, Input, Menu, Segmented, Select, Switch, Textarea } from "./ui";

export const BLOCK_TYPES: { type: BlockType; label: string; icon: IconName; desc: string }[] = [
  { type: "paragraph", label: "Text", icon: "text", desc: "Paragraphs with bold, italic, code and links" },
  { type: "heading", label: "Heading", icon: "heading", desc: "Starts a new part of the story" },
  { type: "image", label: "Image", icon: "image", desc: "One image or video with a caption" },
  { type: "gallery", label: "Gallery", icon: "grid", desc: "Two or three images side by side" },
  { type: "quote", label: "Quote", icon: "quote", desc: "Words from a client or user" },
  { type: "code", label: "Code", icon: "code", desc: "A highlighted code sample" },
  { type: "flow", label: "Diagram", icon: "flow", desc: "Boxes and arrows for how it works" },
  { type: "facts", label: "Key facts", icon: "hash", desc: "Short figures with labels" },
  { type: "callout", label: "Callout", icon: "info", desc: "A highlighted note" },
  { type: "embed", label: "Embed", icon: "play", desc: "YouTube, Vimeo, Figma or a video file" },
  { type: "divider", label: "Divider", icon: "minus", desc: "A horizontal rule" },
];

const META = Object.fromEntries(BLOCK_TYPES.map((b) => [b.type, b])) as Record<BlockType, (typeof BLOCK_TYPES)[number]>;

export function AddBlockMenu({ onAdd, trigger }: { onAdd: (t: BlockType) => void; trigger?: (p: { onClick: () => void; "aria-expanded": boolean }) => React.ReactNode }) {
  return (
    <Menu
      align="start"
      width={560}
      trigger={
        trigger ??
        ((p) => (
          <button type="button" className="add-block" {...p}>
            <Icon name="plus" size={16} /> Add a block
          </button>
        ))
      }
    >
      {(close) => (
        <div className="block-menu">
          {BLOCK_TYPES.map((b) => (
            <button key={b.type} type="button" onClick={() => { onAdd(b.type); close(); }}>
              <span className="row" style={{ gap: 8, fontWeight: 650 }}>
                <Icon name={b.icon} size={16} /> {b.label}
              </span>
              <small>{b.desc}</small>
            </button>
          ))}
        </div>
      )}
    </Menu>
  );
}

function BlockBody({ block, onChange, media, onMedia }: { block: Block; onChange: (b: Block) => void; media: Record<string, MediaDTO>; onMedia: (m: MediaDTO) => void }) {
  const pick = (id: string | null) => (id ? (media[id] ?? null) : null);
  switch (block.type) {
    case "paragraph":
      return <Textarea value={block.text} rows={4} placeholder="Write here. Leave a blank line between paragraphs. **bold**, _italic_, `code`, [link](https://…)" onChange={(e) => onChange({ ...block, text: e.target.value })} aria-label="Text" />;
    case "heading":
      return <Input value={block.text} placeholder="Heading" onChange={(e) => onChange({ ...block, text: e.target.value })} aria-label="Heading" />;
    case "image":
      return (
        <div className="stack" style={{ gap: 10 }}>
          <MediaPicker label="image" value={pick(block.mediaId)} onChange={(m) => { if (m) onMedia(m); onChange({ ...block, mediaId: m?.id ?? null }); }} />
          <AltWarning media={pick(block.mediaId)} onFixed={onMedia} />
          <Input value={block.caption} placeholder="Caption (optional)" onChange={(e) => onChange({ ...block, caption: e.target.value })} aria-label="Caption" />
          <Segmented
            label="Image width"
            value={block.width}
            onChange={(w) => onChange({ ...block, width: w })}
            options={[
              { value: "column", label: "Text width" },
              { value: "wide", label: "Wide" },
              { value: "full", label: "Edge to edge" },
            ]}
          />
        </div>
      );
    case "gallery":
      return (
        <div className="stack" style={{ gap: 10 }}>
          <Segmented
            label="Gallery layout"
            value={block.layout}
            onChange={(l) => onChange({ ...block, layout: l })}
            options={[
              { value: "split", label: "Tall and wide" },
              { value: "two", label: "Two equal" },
              { value: "three", label: "Three equal" },
            ]}
          />
          {block.items.map((it, i) => (
            <div key={it.id} className="row" style={{ alignItems: "flex-start" }}>
              <div className="stack" style={{ gap: 8, flex: 1 }}>
                <MediaPicker label={`image ${i + 1}`} value={pick(it.mediaId)} onChange={(m) => { if (m) onMedia(m); onChange({ ...block, items: block.items.map((x) => (x.id === it.id ? { ...x, mediaId: m?.id ?? null } : x)) }); }} />
                <Input value={it.caption} placeholder="Caption (optional)" aria-label={`Caption ${i + 1}`} onChange={(e) => onChange({ ...block, items: block.items.map((x) => (x.id === it.id ? { ...x, caption: e.target.value } : x)) })} />
              </div>
              <Button size="sm" variant="ghost" iconOnly icon="x" disabled={block.items.length <= 1} onClick={() => onChange({ ...block, items: block.items.filter((x) => x.id !== it.id) })}>
                Remove image {i + 1}
              </Button>
            </div>
          ))}
          <Button size="sm" icon="plus" disabled={block.items.length >= 9} onClick={() => onChange({ ...block, items: [...block.items, { id: blockId(), mediaId: null, caption: "" }] })}>
            Add image
          </Button>
        </div>
      );
    case "quote":
      return (
        <div className="stack" style={{ gap: 10 }}>
          <Textarea value={block.text} rows={3} placeholder="The quote" onChange={(e) => onChange({ ...block, text: e.target.value })} aria-label="Quote" />
          <div className="fields-2">
            <Input value={block.author} placeholder="Name" onChange={(e) => onChange({ ...block, author: e.target.value })} aria-label="Who said it" />
            <Input value={block.role} placeholder="Role and company" onChange={(e) => onChange({ ...block, role: e.target.value })} aria-label="Their role" />
          </div>
        </div>
      );
    case "code":
      return (
        <div className="stack" style={{ gap: 10 }}>
          <div className="fields-3">
            <Input value={block.filename} placeholder="File name (optional)" onChange={(e) => onChange({ ...block, filename: e.target.value })} aria-label="File name" />
            <Select
              aria-label="Language"
              value={block.language}
              onChange={(e) => onChange({ ...block, language: e.target.value })}
              options={["ts", "tsx", "js", "sql", "sh", "py", "go", "rust", "json", "css", "html", "text"].map((l) => ({ value: l, label: l.toUpperCase() }))}
            />
            <Input value={block.highlight} placeholder="Highlight lines, e.g. 3-5" onChange={(e) => onChange({ ...block, highlight: e.target.value })} aria-label="Highlighted lines" />
          </div>
          <Textarea value={block.code} rows={8} className="mono" style={{ fontSize: 13, whiteSpace: "pre", overflowX: "auto" }} spellCheck={false} placeholder="Paste code here" onChange={(e) => onChange({ ...block, code: e.target.value })} aria-label="Code" />
        </div>
      );
    case "flow":
      return (
        <div className="stack" style={{ gap: 10 }}>
          {block.nodes.map((n, i) => (
            <div key={n.id} className="row">
              <span className="badge">{i + 1}</span>
              <Input value={n.title} placeholder="Box title" aria-label={`Step ${i + 1} title`} onChange={(e) => onChange({ ...block, nodes: block.nodes.map((x) => (x.id === n.id ? { ...x, title: e.target.value } : x)) })} />
              <Input value={n.note} placeholder="Short note" aria-label={`Step ${i + 1} note`} onChange={(e) => onChange({ ...block, nodes: block.nodes.map((x) => (x.id === n.id ? { ...x, note: e.target.value } : x)) })} />
              <Switch label={`Highlight step ${i + 1}`} checked={n.highlight} onChange={(v) => onChange({ ...block, nodes: block.nodes.map((x) => (x.id === n.id ? { ...x, highlight: v } : x)) })} />
              <Button size="sm" variant="ghost" iconOnly icon="x" disabled={block.nodes.length <= 1} onClick={() => onChange({ ...block, nodes: block.nodes.filter((x) => x.id !== n.id), branch: block.branch && block.branch.from >= block.nodes.length - 1 ? null : block.branch })}>
                Remove step {i + 1}
              </Button>
            </div>
          ))}
          <div className="row">
            <Button size="sm" icon="plus" disabled={block.nodes.length >= 6} onClick={() => onChange({ ...block, nodes: [...block.nodes, { id: blockId(), title: "Step", note: "", highlight: false }] })}>
              Add box
            </Button>
            <Button size="sm" variant="ghost" icon="flow" onClick={() => onChange({ ...block, branch: block.branch ? null : { from: Math.min(1, block.nodes.length - 1), label: "Also", title: "Branch", note: "" } })}>
              {block.branch ? "Remove branch" : "Add a branch below"}
            </Button>
          </div>
          {block.branch && (
            <div className="fields-2">
              <Field label="Branches from">
                <Select value={String(block.branch.from)} onChange={(e) => onChange({ ...block, branch: { ...block.branch!, from: Number(e.target.value) } })} options={block.nodes.map((n, i) => ({ value: String(i), label: `${i + 1}. ${n.title}` }))} />
              </Field>
              <Field label="Arrow label">
                <Input value={block.branch.label} onChange={(e) => onChange({ ...block, branch: { ...block.branch!, label: e.target.value } })} />
              </Field>
              <Field label="Box title">
                <Input value={block.branch.title} onChange={(e) => onChange({ ...block, branch: { ...block.branch!, title: e.target.value } })} />
              </Field>
              <Field label="Box note">
                <Input value={block.branch.note} onChange={(e) => onChange({ ...block, branch: { ...block.branch!, note: e.target.value } })} />
              </Field>
            </div>
          )}
          <Input value={block.caption} placeholder="Caption (optional)" onChange={(e) => onChange({ ...block, caption: e.target.value })} aria-label="Diagram caption" />
        </div>
      );
    case "facts":
      return (
        <div className="stack" style={{ gap: 8 }}>
          {block.items.map((f, i) => (
            <div key={f.id} className="row">
              <Input value={f.value} placeholder="4×" style={{ width: 120 }} aria-label={`Fact ${i + 1} value`} onChange={(e) => onChange({ ...block, items: block.items.map((x) => (x.id === f.id ? { ...x, value: e.target.value } : x)) })} />
              <Input value={f.label} placeholder="What it means" aria-label={`Fact ${i + 1} label`} onChange={(e) => onChange({ ...block, items: block.items.map((x) => (x.id === f.id ? { ...x, label: e.target.value } : x)) })} />
              <Button size="sm" variant="ghost" iconOnly icon="x" onClick={() => onChange({ ...block, items: block.items.filter((x) => x.id !== f.id) })}>
                Remove fact {i + 1}
              </Button>
            </div>
          ))}
          <Button size="sm" icon="plus" disabled={block.items.length >= 6} onClick={() => onChange({ ...block, items: [...block.items, { id: blockId(), value: "", label: "" }] })}>
            Add fact
          </Button>
        </div>
      );
    case "callout":
      return (
        <div className="stack" style={{ gap: 10 }}>
          <Segmented
            label="Callout style"
            value={block.tone}
            onChange={(t) => onChange({ ...block, tone: t })}
            options={[
              { value: "note", label: "Quiet" },
              { value: "accent", label: "Accent colour" },
            ]}
          />
          <Textarea value={block.text} rows={3} onChange={(e) => onChange({ ...block, text: e.target.value })} aria-label="Callout text" />
        </div>
      );
    case "embed":
      return (
        <div className="stack" style={{ gap: 10 }}>
          <Input value={block.url} placeholder="https://www.youtube.com/watch?v=…" onChange={(e) => onChange({ ...block, url: e.target.value })} aria-label="Link to embed" />
          <div className="row">
            <Segmented
              label="Shape"
              value={block.ratio}
              onChange={(r) => onChange({ ...block, ratio: r })}
              options={[
                { value: "16:9", label: "16:9" },
                { value: "4:3", label: "4:3" },
                { value: "1:1", label: "Square" },
              ]}
            />
            <Input value={block.caption} placeholder="Caption (optional)" onChange={(e) => onChange({ ...block, caption: e.target.value })} aria-label="Embed caption" />
          </div>
        </div>
      );
    case "divider":
      return <p className="muted small">A horizontal rule between parts of the story.</p>;
  }
}

export function BlockEditor({ blocks, onChange, media, onMedia }: { blocks: Block[]; onChange: (b: Block[]) => void; media: Record<string, MediaDTO>; onMedia: (m: MediaDTO) => void }) {
  const update = (b: Block) => onChange(blocks.map((x) => (x.id === b.id ? b : x)));
  const insertAfter = (index: number, type: BlockType) => {
    const next = [...blocks];
    next.splice(index + 1, 0, newBlock(type));
    onChange(next);
  };
  return (
    <div className="blocks">
      <SortableList items={blocks} onReorder={onChange} as="div" className="blocks">
        {(b, handle, i) => (
          <div className={`blk blk--${b.type}`} style={{ marginBottom: 10 }}>
            <div className="blk-head">
              {handle}
              <span className="blk-type">
                <Icon name={META[b.type].icon} size={14} /> {META[b.type].label}
              </span>
              <span style={{ flex: 1 }} />
              <AddBlockMenu
                onAdd={(t) => insertAfter(i, t)}
                trigger={(p) => (
                  <Button size="sm" variant="ghost" iconOnly icon="plus" {...p}>
                    Add a block below
                  </Button>
                )}
              />
              <Menu
                trigger={(p) => (
                  <Button size="sm" variant="ghost" iconOnly icon="more" {...p}>
                    Block actions
                  </Button>
                )}
              >
                {(close) => (
                  <>
                    <button type="button" disabled={i === 0} onClick={() => { const n = [...blocks]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; onChange(n); close(); }}>
                      <Icon name="chevronUp" size={16} /> Move up
                    </button>
                    <button type="button" disabled={i === blocks.length - 1} onClick={() => { const n = [...blocks]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; onChange(n); close(); }}>
                      <Icon name="chevronDown" size={16} /> Move down
                    </button>
                    <button type="button" onClick={() => { const n = [...blocks]; n.splice(i + 1, 0, { ...structuredClone(b), id: blockId() }); onChange(n); close(); }}>
                      <Icon name="copy" size={16} /> Duplicate
                    </button>
                    <div className="menu-sep" />
                    <button type="button" className="danger" onClick={() => { onChange(blocks.filter((x) => x.id !== b.id)); close(); }}>
                      <Icon name="trash" size={16} /> Delete block
                    </button>
                  </>
                )}
              </Menu>
            </div>
            <div className="blk-body">
              <BlockBody block={b} onChange={update} media={media} onMedia={onMedia} />
            </div>
          </div>
        )}
      </SortableList>
      <AddBlockMenu onAdd={(t) => onChange([...blocks, newBlock(t)])} />
    </div>
  );
}
