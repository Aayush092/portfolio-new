import "server-only";

/**
 * The site's public address, without a trailing slash: SITE_URL, or on Vercel the project's
 * production domain when SITE_URL isn't set, so shared links never point at localhost.
 */
export function siteUrl() {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return (process.env.SITE_URL || (vercel ? `https://${vercel}` : "http://localhost:3100")).replace(/\/+$/, "");
}
