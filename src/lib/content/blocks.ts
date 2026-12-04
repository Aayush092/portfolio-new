import { z } from "zod";

const id = z.string().min(1).max(40);
const mediaId = z.string().max(40).nullable();

export const BlockSchema = z.discriminatedUnion("type", [
  z.object({ id, type: z.literal("paragraph"), text: z.string().max(8000) }),
  z.object({ id, type: z.literal("heading"), text: z.string().max(200) }),
  z.object({ id, type: z.literal("image"), mediaId, caption: z.string().max(400), width: z.enum(["column", "wide", "full"]) }),
  z.object({
    id,
    type: z.literal("gallery"),
    layout: z.enum(["two", "three", "split"]),
    items: z.array(z.object({ id, mediaId, caption: z.string().max(400) })).max(9),
  }),
  z.object({ id, type: z.literal("quote"), text: z.string().max(1200), author: z.string().max(100), role: z.string().max(160) }),
  z.object({
    id,
    type: z.literal("code"),
    code: z.string().max(20000),
    language: z.string().max(30),
    filename: z.string().max(120),
    highlight: z.string().max(60),
  }),
  z.object({
    id,
    type: z.literal("flow"),
    nodes: z.array(z.object({ id, title: z.string().max(60), note: z.string().max(140), highlight: z.boolean() })).min(1).max(6),
    branch: z
      .object({ from: z.number().int().min(0).max(5), label: z.string().max(80), title: z.string().max(60), note: z.string().max(140) })
      .nullable(),
    caption: z.string().max(400),
  }),
  z.object({ id, type: z.literal("facts"), items: z.array(z.object({ id, value: z.string().max(40), label: z.string().max(120) })).max(6) }),
  z.object({ id, type: z.literal("callout"), text: z.string().max(2000), tone: z.enum(["note", "accent"]) }),
  z.object({ id, type: z.literal("embed"), url: z.string().max(500), caption: z.string().max(400), ratio: z.enum(["16:9", "4:3", "1:1"]) }),
  z.object({ id, type: z.literal("divider") }),
]);

export type Block = z.infer<typeof BlockSchema>;
export type BlockType = Block["type"];
export const BlocksSchema = z.array(BlockSchema).max(200);

export function parseBlocks(raw: unknown): Block[] {
  const result = BlocksSchema.safeParse(raw);
  if (result.success) return result.data;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((b) => {
    const r = BlockSchema.safeParse(b);
    return r.success ? [r.data] : [];
  });
}

export function blockId() {
  return Math.random().toString(36).slice(2, 10);
}

export function newBlock(type: BlockType): Block {
  const b = blockId();
  switch (type) {
    case "paragraph":
      return { id: b, type, text: "" };
    case "heading":
      return { id: b, type, text: "" };
    case "image":
      return { id: b, type, mediaId: null, caption: "", width: "wide" };
    case "gallery":
      return { id: b, type, layout: "split", items: [{ id: blockId(), mediaId: null, caption: "" }, { id: blockId(), mediaId: null, caption: "" }] };
    case "quote":
      return { id: b, type, text: "", author: "", role: "" };
    case "code":
      return { id: b, type, code: "", language: "ts", filename: "", highlight: "" };
    case "flow":
      return {
        id: b,
        type,
        nodes: [
          { id: blockId(), title: "Input", note: "", highlight: false },
          { id: blockId(), title: "Process", note: "", highlight: true },
          { id: blockId(), title: "Output", note: "", highlight: false },
        ],
        branch: null,
        caption: "",
      };
    case "facts":
      return { id: b, type, items: [{ id: blockId(), value: "", label: "" }] };
    case "callout":
      return { id: b, type, text: "", tone: "note" };
    case "embed":
      return { id: b, type, url: "", caption: "", ratio: "16:9" };
    case "divider":
      return { id: b, type };
  }
}

export function mediaIdsInBlocks(blocks: Block[]) {
  const ids = new Set<string>();
  for (const b of blocks) {
    if (b.type === "image" && b.mediaId) ids.add(b.mediaId);
    if (b.type === "gallery") for (const it of b.items) if (it.mediaId) ids.add(it.mediaId);
  }
  return [...ids];
}

/** Groups blocks into sections that start at each heading, for tables of contents and side-heading layouts. */
export function groupByHeading(blocks: Block[]) {
  const groups: { id: string; heading: string | null; blocks: Block[] }[] = [];
  for (const b of blocks) {
    if (b.type === "heading") {
      groups.push({ id: slugify(b.text) || b.id, heading: b.text, blocks: [] });
    } else {
      if (!groups.length) groups.push({ id: "intro", heading: null, blocks: [] });
      groups[groups.length - 1].blocks.push(b);
    }
  }
  return groups;
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
