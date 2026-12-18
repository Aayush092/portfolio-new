import { SectionHead } from "@/components/site/Chrome";
import type { ProjectDTO } from "@/lib/content/types";
import type { SiteContext } from "@/lib/site/context";
import { fieldAttrs } from "@/lib/site/render";
import type { Section } from "@/lib/site/schema";
import { sectionOption } from "@/lib/site/sections";

/** One group per line, "Databases: PostgreSQL, MySQL". Commas inside brackets don't split: "AWS (EC2, S3)". */
export function parseSkills(raw: string) {
  return raw
    .split("\n")
    .map((line) => {
      const at = line.indexOf(":");
      const list = at === -1 ? line : line.slice(at + 1);
      return {
        name: at === -1 ? "" : line.slice(0, at).trim(),
        skills: list.split(/,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean),
      };
    })
    .filter((g) => g.skills.length);
}

const words = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9.+#]+/g, " ").trim()} `;

/**
 * The technology in the projects' stacks that a skill stands for: the same name, or one the skill
 * mentions, so "AWS (EC2, S3)" finds projects built with "AWS". The longest match wins.
 */
export function matchSkill(skill: string, projects: Pick<ProjectDTO, "stack">[]) {
  const text = words(skill);
  const tech = [...new Set(projects.flatMap((p) => p.stack))].filter((t) => text.includes(words(t))).sort((a, b) => b.length - a.length)[0];
  return tech ? { tech, count: projects.filter((p) => p.stack.includes(tech)).length } : null;
}

/** Skills in labelled rows. One that a published project uses links to the Work page, filtered to those projects. */
export function Skills({ section, ctx }: { section: Section; ctx: SiteContext }) {
  const groups = parseSkills(sectionOption<string>(section, "groups"));
  const link = sectionOption<boolean>(section, "linkProjects");
  if (!groups.length) return null;
  const attrs = fieldAttrs(sectionOption<string>(section, "band"));
  return (
    <section id={section.anchor || undefined} className={`section skills ${attrs.style ? "field" : ""}`} {...attrs}>
      <div className="wrap">
        <SectionHead title={section.title} intro={section.intro} />
        <ul className="skills-rows" data-reveal="rows">
          {groups.map((g, i) => (
            <li key={i} style={{ "--ri": i } as React.CSSProperties}>
              {g.name && <h3 className="skills-name">{g.name}</h3>}
              <ul className="skills-list">
                {g.skills.map((s) => {
                  const used = link ? matchSkill(s, ctx.projects) : null;
                  return (
                    <li key={s}>
                      {used ? (
                        <a className="skill skill--link" href={`/work?filter=${encodeURIComponent(used.tech)}`}>
                          {s}
                          <span className="sr-only">: see {used.count === 1 ? "the project" : `the ${used.count} projects`}</span>
                          <span className="skill-count" aria-hidden="true">
                            {used.count}
                          </span>
                        </a>
                      ) : (
                        <span className="skill">{s}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
