import "server-only";
import { cache } from "react";
import { getMediaMap, getPosts, getProjects } from "@/lib/content/queries";
import { getSiteForRequest } from "./store";

/** Everything a public page needs, loaded once per request. */
export const getSiteContext = cache(async () => {
  const { site, preview } = await getSiteForRequest();
  const [projects, posts] = await Promise.all([getProjects(), getPosts()]);
  const media = await getMediaMap([site.profile.portraitId, site.profile.cvId, site.seo.ogImageId]);
  return {
    site,
    preview,
    projects,
    posts,
    portrait: site.profile.portraitId ? (media[site.profile.portraitId] ?? null) : null,
    cv: site.profile.cvId ? (media[site.profile.cvId] ?? null) : null,
    ogImage: site.seo.ogImageId ? (media[site.seo.ogImageId] ?? null) : null,
  };
});

export type SiteContext = Awaited<ReturnType<typeof getSiteContext>>;
