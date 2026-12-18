import type { CommandItem } from "@/components/site/CommandMenu";
import type { SiteContext } from "@/lib/site/context";
import { About } from "./About";
import { Contact } from "./Contact";
import { Experience } from "./Experience";
import { Hero } from "./Hero";
import { Marquee } from "./Marquee";
import { NotesSection } from "./Notes";
import { CtaSection, TextSection } from "./Misc";
import { Numbers } from "./Numbers";
import { Services } from "./Services";
import { Skills } from "./Skills";
import { Work } from "./Work";

export function Sections({ ctx, commands }: { ctx: SiteContext; commands: CommandItem[] }) {
  return (
    <>
      {ctx.site.sections
        .filter((s) => s.visible)
        .map((section, i) => {
          switch (section.type) {
            case "hero":
              return <Hero key={section.id} section={section} ctx={ctx} commands={commands} />;
            case "marquee":
              return <Marquee key={section.id} section={section} />;
            case "numbers":
              return <Numbers key={section.id} section={section} />;
            case "work":
              return <Work key={section.id} section={section} ctx={ctx} lead={i === 0} />;
            case "services":
              return <Services key={section.id} section={section} ctx={ctx} />;
            case "about":
              return <About key={section.id} section={section} ctx={ctx} />;
            case "experience":
              return <Experience key={section.id} section={section} ctx={ctx} />;
            case "skills":
              return <Skills key={section.id} section={section} ctx={ctx} />;
            case "notes":
              return <NotesSection key={section.id} section={section} ctx={ctx} />;
            case "contact":
              return <Contact key={section.id} section={section} ctx={ctx} />;
            case "text":
              return <TextSection key={section.id} section={section} />;
            case "cta":
              return <CtaSection key={section.id} section={section} />;
            default:
              return null;
          }
        })}
    </>
  );
}
