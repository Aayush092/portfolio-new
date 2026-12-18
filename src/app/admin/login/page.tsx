import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { readSession } from "@/lib/auth/session";
import { setupKeyRequired } from "@/lib/auth/setup-key";
import { getPublishedSite } from "@/lib/site/store";
import { fontStack, googleFontsHref } from "@/lib/theme/fonts";
import { db } from "@/lib/db";
import { LoginForm } from "./LoginForm";
import { SetupForm } from "./SetupForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  const session = await readSession();
  if (session?.verified) redirect("/admin");
  const [site, users] = await Promise.all([getPublishedSite(), db.user.count()]);
  const firstRun = users === 0;
  const t = site.theme;
  const fonts = googleFontsHref([t.fonts.display]);
  const name = t.type.displayCase === "uppercase" ? site.profile.name.toUpperCase() : site.profile.name;
  const words = name.split(/\s+/);

  return (
    <main className="login">
      {fonts && <link rel="stylesheet" href={fonts} precedence="default" />}
      <div className="login-art" style={{ background: t.light.accent, color: t.light.accentText }}>
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 40 }}>
          <p style={{ fontWeight: 650 }}>{site.profile.name}</p>
          <div>
            {words.map((w, i) => (
              <div
                key={i}
                className="login-word"
                style={{
                  fontFamily: fontStack(t.fonts.display),
                  fontWeight: t.type.displayWeight,
                  letterSpacing: `${t.type.displayTracking}em`,
                  fontSize: "clamp(64px, 10vw, 168px)",
                  lineHeight: 0.86,
                  animation: `login-rise 1s ${0.1 + i * 0.12}s cubic-bezier(.2,.9,.1,1) both`,
                }}
              >
                {w}
              </div>
            ))}
            <p style={{ marginTop: 24, maxWidth: 360, opacity: 0.85 }}>Content, layout, theme and inbox for your portfolio, all in one place.</p>
          </div>
        </div>
        <style>{`@keyframes login-rise{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:none}}`}</style>
      </div>
      <div className="login-form-wrap">{firstRun ? <SetupForm needsKey={setupKeyRequired()} /> : <LoginForm initialStep={session && !session.verified ? "totp" : "password"} />}</div>
    </main>
  );
}
