import { buildCommandItems } from "@/lib/site/commands";
import type { SiteContext } from "@/lib/site/context";
import { themeCss, themeFontsHref } from "@/lib/theme/css";
import { inlineFonts } from "@/lib/theme/fonts-inline";
import { Analytics } from "./Analytics";
import { CommandMenu } from "./CommandMenu";
import { MotionLayer } from "./MotionLayer";
import { Tooltips } from "./Tooltips";
import { PreviewBar, PreviewBridge } from "./Preview";
import { Transitions } from "./Transitions";

/** Theme variables, fonts and the site-wide interactive pieces, wrapped around every public page. */
export async function SiteShell({ ctx, children }: { ctx: SiteContext; children: React.ReactNode }) {
  const t = ctx.site.theme;
  const fonts = themeFontsHref(t);
  const wanted = [{ family: t.fonts.display.family, weight: t.type.displayWeight }, { family: t.fonts.body.family, weight: 400 }];
  const inlined = await inlineFonts(fonts, wanted, t.fonts.display.family);
  const commands = buildCommandItems(ctx);
  return (
    <div
      className="site"
      id="top"
      data-motion={t.motion.level}
      data-reveal-style={t.motion.level === "off" ? "none" : t.motion.reveal}
      data-smooth={t.motion.smoothScroll ? "on" : "off"}
      data-cursor={t.motion.cursor ? "on" : "off"}
      data-magnetic={t.motion.magnetic ? "on" : "off"}
      data-parallax={t.motion.parallax ? "on" : "off"}
      data-grain={t.effects.grain ? "on" : "off"}
      data-wdth={t.fonts.display.wdth ? "on" : "off"}
      data-selection={t.effects.accentSelection ? "accent" : "default"}
      data-underline={t.effects.underline}
    >
      <style id="pf-theme" dangerouslySetInnerHTML={{ __html: themeCss(t) }} />
      {/* The Latin files of the display and body fonts are needed for the first paint, so fetch them early. */}
      {inlined?.preload.map((url) => <link key={url} rel="preload" href={url} as="font" type="font/woff2" crossOrigin="anonymous" />)}
      {inlined ? (
        <style id="pf-fonts" dangerouslySetInnerHTML={{ __html: inlined.css }} />
      ) : (
        fonts && (
          <>
            <link rel="preconnect" href="https://fonts.googleapis.com" />
            <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
            <link rel="stylesheet" href={fonts} precedence="default" />
          </>
        )
      )}
      <a className="skip-link" href="#main" data-native="">
        Skip to content
      </a>
      {children}
      {ctx.site.features.commandMenu && <CommandMenu items={commands} email={ctx.site.profile.email} />}
      <Transitions style={t.motion.level === "off" ? "none" : t.motion.transition} />
      <MotionLayer />
      <Tooltips />
      {ctx.site.features.analytics && !ctx.preview && <Analytics respectDoNotTrack={ctx.site.features.respectDoNotTrack} />}
      {ctx.preview && (
        <>
          <PreviewBar />
          <PreviewBridge />
        </>
      )}
    </div>
  );
}
