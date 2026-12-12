/**
 * Thread addresses: department-batch-section-semester, always all four parts,
 * e.g. "cse-60-a-3.3" for /cse-60-a-3.3 (decided at checkpoint 2).
 *
 * The site's own pages (/new, /admin, /demo …) can never look like this, so
 * there's no list of reserved names.
 */

/** MU's departments, in the order shown in lists. To add one, add a line. */
export const DEPARTMENTS = [
  { code: "cse", name: "Computer Science & Engineering" },
  { code: "swe", name: "Software Engineering" },
  { code: "eee", name: "Electrical & Electronic Engineering" },
  { code: "ds", name: "Data Science" },
  { code: "bba", name: "Business Administration" },
  { code: "law", name: "Law & Justice" },
  { code: "eng", name: "English" },
  { code: "eco", name: "Economics" },
] as const;

/** Year.term, "1.1" to "4.3". */
export const SEMESTERS = [1, 2, 3, 4].flatMap((year) => [1, 2, 3].map((term) => `${year}.${term}`));

export type SlugParts = {
  department: string;
  /** "1" to "999", no leading zeros. */
  batch: string;
  /** One letter; a batch without sections uses "a". */
  section: string;
  semester: string;
};

const SLUG = /^([a-z]+)-([1-9]\d{0,2})-([a-z])-(\d\.\d)$/;

/** The four parts of an address, or null if it can't be a thread's. Expects lowercase. */
export function parseSlug(slug: string): SlugParts | null {
  const match = SLUG.exec(slug);
  if (!match) return null;
  const [, department, batch, section, semester] = match;
  if (!DEPARTMENTS.some((d) => d.code === department) || !SEMESTERS.includes(semester)) return null;
  return { department, batch, section, semester };
}

/** Put an address together from form fields, or null if they don't make a valid one. */
export function buildSlug({ department, batch, section, semester }: SlugParts): string | null {
  const slug = [department, batch, section, semester].map((p) => p.trim().toLowerCase()).join("-");
  return isValidSlug(slug) ? slug : null;
}

export const isValidSlug = (slug: string) => parseSlug(slug) !== null;

/**
 * The board or archive address in something an admin typed or pasted: a whole
 * link, "/archive/cse-60-a-3.3-2026" or just "CSE-60-a-3.3". Null if there's none.
 */
export function addressIn(typed: string): string | null {
  const path = typed
    .trim()
    .toLowerCase()
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "");
  const last = path.split("/").pop() ?? "";
  const [, thread] = /^(.+?)(?:-\d{4}(?:-\d+)?)?$/.exec(last) ?? [];
  return thread && isValidSlug(thread) ? last : null;
}

/** What to call a thread: its title, or its address written out ("CSE 60A · 3.3"). */
export function threadTitle(thread: { title?: string; slug: string }): string {
  const title = thread.title?.trim();
  if (title) return title;
  const parts = parseSlug(thread.slug);
  if (!parts) return thread.slug.toUpperCase();
  return `${parts.department} ${parts.batch}${parts.section} · ${parts.semester}`.toUpperCase();
}
