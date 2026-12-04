import "./(site)/site.css";
import "./(site)/motion.css";
import { Footer, Nav } from "@/components/site/Chrome";
import { SiteShell } from "@/components/site/SiteShell";
import { getSiteContext } from "@/lib/site/context";

export default async function NotFound() {
  const ctx = await getSiteContext();
  return (
    <SiteShell ctx={ctx}>
      <Nav ctx={ctx} onHome={false} />
      <main id="main" className="wrap nf">
        <p className="display nf-code" aria-hidden="true">
          404
        </p>
        <h1 className="display" style={{ fontSize: "var(--t-4)", marginTop: 24 }}>
          This page isn&apos;t here.
        </h1>
        <p>It may have moved, or the link has a typo. The work and contact details are on the home page.</p>
        <div className="hero-actions">
          <a className="btn btn-primary" href="/">
            Go to the home page
          </a>
          <a className="btn btn-ghost" href="/work">
            See all work
          </a>
        </div>
      </main>
      <Footer ctx={ctx} />
    </SiteShell>
  );
}
