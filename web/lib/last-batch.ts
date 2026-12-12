import { buildSlug, parseSlug, type SlugParts } from "./slug";

/**
 * The batch someone last looked up on the homepage, remembered on their
 * device. Saved as an address ("cse-60-a-3.3"), so reading it back goes
 * through the same checks as any address; anything else counts as nothing.
 */

const KEY = "mu-whatsleft:last-batch";

/** The saved address, or "" when there's none (or storage is blocked). */
export function readLastBatch(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveLastBatch(parts: SlugParts): void {
  const slug = buildSlug(parts);
  if (!slug) return;
  try {
    window.localStorage.setItem(KEY, slug);
  } catch {
    // Storage blocked: the board still opens, it just isn't remembered.
  }
}

/** Form fields from a saved address. Sections are shown as capitals. */
export function fieldsFrom(saved: string): SlugParts {
  const parts = parseSlug(saved);
  return parts
    ? { ...parts, section: parts.section.toUpperCase() }
    : { department: "", batch: "", section: "", semester: "" };
}
