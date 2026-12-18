import type { ComponentProps } from "react";
import type { SiteContext } from "@/lib/site/context";
import { lineWidth } from "@/lib/theme/text-width";
import { FitText } from "./FitText";

/**
 * A single line that exactly fills its container. The server works out how wide the text is in the
 * theme's display font, so the line has its final size from the first paint.
 * `asTyped` is for text that ignores the theme's uppercase setting, such as an email address.
 */
export async function FitLine({ ctx, asTyped = false, ...props }: { ctx: SiteContext; asTyped?: boolean } & Omit<ComponentProps<typeof FitText>, "em" | "letters">) {
  const theme = ctx.site.theme;
  const line = await lineWidth(theme, props.text, !asTyped && theme.type.displayCase === "uppercase");
  return <FitText {...props} em={line?.em} letters={line?.letters} />;
}
