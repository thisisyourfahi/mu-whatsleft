/**
 * Thread addresses (the "60a-3.3" in /60a-3.3).
 *
 * DRAFT rules, to be settled at checkpoint 2. T4.2 builds on this for
 * creating threads.
 */

/** 2–32 characters: lowercase letters, digits, "." and "-", starting with a letter or digit. */
const SLUG_PATTERN = /^[a-z0-9][a-z0-9.-]{1,31}$/;

/** Addresses the site itself uses (or will), so they can never be a thread. */
const RESERVED: ReadonlySet<string> = new Set([
  "new", "api", "auth", "login", "logout", "me", "admin", "archive", "about",
  "settings", "demo", "_next", "favicon.ico", "robots.txt", "sitemap.xml",
]);

/** Could a thread live at this address? Expects lowercase. */
export function isValidSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug) && !RESERVED.has(slug);
}

/** What to call a thread: its title, or its address in capitals ("60A-3.3"). */
export function threadTitle(thread: { title?: string; slug: string }): string {
  return thread.title?.trim() || thread.slug.toUpperCase();
}
