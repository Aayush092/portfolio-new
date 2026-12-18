import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/*
 * A new site asks its first visitor to create the owner account. Online that visitor could be
 * anyone, so outside development the form also asks for ADMIN_SETUP_KEY, which only the person who
 * deployed the site knows. Without the key set, no owner account can be created.
 */

export const setupKeyRequired = () => process.env.NODE_ENV === "production";

export function setupKeyProblem(given: string) {
  if (!setupKeyRequired()) return null;
  const key = process.env.ADMIN_SETUP_KEY;
  if (!key) return "Set ADMIN_SETUP_KEY in the site's environment variables and redeploy, then enter it here.";
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(given.trim()), hash(key)) ? null : "That setup key isn't right. It is the ADMIN_SETUP_KEY you set when deploying.";
}
