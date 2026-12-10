import { Footer, Nav } from "@/components/site/Chrome";
import { JsonLd } from "@/components/site/JsonLd";
import { homeGraph } from "@/lib/seo/structured";
import { Sections } from "@/components/site/sections/Sections";
import { buildCommandItems } from "@/lib/site/commands";
import { getSiteContext } from "@/lib/site/context";
import { fieldAttrs } from "@/lib/site/render";
import { sectionOption } from "@/lib/site/sections";

export const revalidate = 3600;

export default async function HomePage() {
  const ctx = await getSiteContext();
  const commands = buildCommandItems(ctx);
  const first = ctx.site.sections.find((s) => s.visible);
  const tone = first && (first.type === "hero" || first.type === "cta") ? fieldAttrs(sectionOption<string>(first, "field"), sectionOption<string>(first, "fieldColor")) : undefined;
  const last = [...ctx.site.sections].reverse().find((s) => s.visible);
  const footTone =
    last && (last.type === "contact" || last.type === "cta") ? fieldAttrs(sectionOption<string>(last, "field"), sectionOption<string>(last, "fieldColor")) : undefined;

  return (
    <>
      <JsonLd data={homeGraph(ctx)} />
      <Nav ctx={ctx} onHome tone={tone} />
      <main id="main">
        <Sections ctx={ctx} commands={commands} />
      </main>
      <Footer ctx={ctx} tone={footTone?.style ? footTone : undefined} />
    </>
  );
}
