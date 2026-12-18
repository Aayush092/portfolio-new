import type { Block, BlockType } from "./blocks";

// Apart from blocks.ts so the block editor doesn't send the validation library to the browser.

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
