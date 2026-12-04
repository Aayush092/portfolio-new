"use client";

import { Reorder, useDragControls } from "motion/react";
import type { ReactNode } from "react";
import { Icon } from "@/components/Icon";

/** A vertical list you can reorder by dragging the grip handle. Items need a stable `id`. */
export function SortableList<T extends { id: string }>({
  items,
  onReorder,
  children,
  className = "",
  as = "ul",
}: {
  items: T[];
  onReorder: (items: T[]) => void;
  children: (item: T, handle: ReactNode, index: number) => ReactNode;
  className?: string;
  as?: "ul" | "ol" | "div";
}) {
  return (
    <Reorder.Group as={as} axis="y" values={items} onReorder={onReorder} className={className} style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {items.map((item, i) => (
        <SortableItem key={item.id} item={item} index={i}>
          {children}
        </SortableItem>
      ))}
    </Reorder.Group>
  );
}

function SortableItem<T extends { id: string }>({ item, index, children }: { item: T; index: number; children: (item: T, handle: ReactNode, index: number) => ReactNode }) {
  const controls = useDragControls();
  const handle = (
    <button type="button" className="drag" aria-label="Drag to reorder" onPointerDown={(e) => controls.start(e)}>
      <Icon name="grip" size={16} />
    </button>
  );
  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      className="reorder-item"
      style={{ background: "transparent" }}
      whileDrag={{ scale: 1.01, zIndex: 10, boxShadow: "0 18px 40px -16px rgba(0,0,0,.35)", borderRadius: 12 }}
    >
      {children(item, handle, index)}
    </Reorder.Item>
  );
}

export function moveItem<T>(list: T[], from: number, to: number) {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [it] = next.splice(from, 1);
  next.splice(to, 0, it);
  return next;
}
