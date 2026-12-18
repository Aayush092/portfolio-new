import "server-only";

/*
 * Keeps one visitor from flooding a public endpoint. Counts live in this server's memory: on a
 * host that runs several copies each counts for itself, which is enough to stop a runaway script
 * from filling the database, without a database query per request.
 */

const hits = new Map<string, { count: number; until: number }>();
const MAX_KEYS = 5000;

/** True once `key` has been seen more than `max` times within `windowMs`. */
export function throttled(key: string, max: number, windowMs: number, now = Date.now()) {
  const hit = hits.get(key);
  if (!hit || hit.until <= now) {
    if (hits.size >= MAX_KEYS) for (const [k, h] of hits) if (h.until <= now) hits.delete(k);
    if (hits.size >= MAX_KEYS) hits.clear();
    hits.set(key, { count: 1, until: now + windowMs });
    return false;
  }
  hit.count++;
  return hit.count > max;
}
