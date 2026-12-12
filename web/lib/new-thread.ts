import { buildSlug, type SlugParts } from "./slug";

/**
 * The "Create a thread" form: its fields and what makes them valid. Used in
 * the browser for quick feedback and on the server, where it counts.
 */

export const MAX_TITLE_LENGTH = 40;
export const MAX_THREADS_PER_PERSON = 10;

export type NewThreadFields = SlugParts & { title: string };
export type FieldErrors = Partial<Record<keyof NewThreadFields, string>>;

export const FIELD_NAMES = ["department", "batch", "section", "semester", "title"] as const;

/** Read the fields from a form or an address. Anything missing becomes "". */
export function readFields(get: (name: string) => unknown): NewThreadFields {
  const text = (name: string) => {
    const value = get(name);
    return typeof value === "string" ? value.slice(0, 200) : "";
  };
  return {
    department: text("department"),
    batch: text("batch"),
    section: text("section"),
    semester: text("semester"),
    title: text("title"),
  };
}

/** The create page with these fields filled in. */
export function newThreadHref(fields: Partial<NewThreadFields>): string {
  const params = new URLSearchParams();
  for (const name of FIELD_NAMES) if (fields[name]) params.set(name, fields[name]);
  return params.size > 0 ? `/new?${params}` : "/new";
}

type Checked =
  | { ok: true; slug: string; title: string | undefined }
  | { ok: false; errors: FieldErrors };

export function checkNewThread(fields: NewThreadFields): Checked {
  const errors: FieldErrors = {};
  // Judge each field on its own, by putting it in an otherwise valid address.
  const valid = { department: "cse", batch: "1", section: "a", semester: "1.1" };
  const isFine = (part: keyof SlugParts) => buildSlug({ ...valid, [part]: fields[part] }) !== null;

  if (!isFine("department")) errors.department = "Choose a department.";
  if (!isFine("batch")) errors.batch = "A number, like 60.";
  if (!isFine("section")) errors.section = "One letter. No sections? Use A.";
  if (!isFine("semester")) errors.semester = "Choose a semester.";

  const title = fields.title.replace(/\s+/g, " ").trim();
  if ([...title].length > MAX_TITLE_LENGTH) {
    errors.title = `At most ${MAX_TITLE_LENGTH} characters.`;
  }

  const slug = buildSlug(fields);
  if (Object.keys(errors).length > 0 || slug === null) return { ok: false, errors };
  return { ok: true, slug, title: title || undefined };
}
