import { SectionHead } from "@/components/site/Chrome";
import { fieldAttrs } from "@/lib/site/render";
import type { Section } from "@/lib/site/schema";
import { sectionOption } from "@/lib/site/sections";
import { CountUp } from "./CountUp";

/** One figure per line, written as "80%+ | cut in AI model cost". */
export function parseNumbers(raw: string) {
  return raw
    .split("\n")
    .map((line) => {
      const [value, ...label] = line.split("|");
      return { value: value.trim(), label: label.join("|").trim() };
    })
    .filter((n) => n.value);
}

/** A band of headline results, set huge, that count up the first time they scroll into view. */
export function Numbers({ section }: { section: Section }) {
  const items = parseNumbers(sectionOption<string>(section, "items")).slice(0, 8);
  if (!items.length) return null;
  const attrs = fieldAttrs(sectionOption<string>(section, "field"), sectionOption<string>(section, "fieldColor"));
  return (
    <section id={section.anchor || undefined} className={`nums ${attrs.style ? "field" : ""}`} {...attrs} aria-label={section.title || "Results in numbers"}>
      <div className="wrap">
        <SectionHead title={section.title} intro={section.intro} />
        <CountUp items={items} count={sectionOption<boolean>(section, "countUp")} />
      </div>
    </section>
  );
}
