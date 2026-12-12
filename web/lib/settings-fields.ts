/**
 * What's valid in a board's settings. Used in the browser for quick feedback
 * and on the server, where it counts.
 */

export const MAX_TITLE_LENGTH = 40;
export const MAX_EDITORS = 20;
/** The longest an email address can be. */
export const MAX_EMAIL_LENGTH = 254;

type Checked = { ok: true; value: string } | { ok: false; error: string };

/** An empty title is fine: the board is named after its address then. */
export function checkTitle(typed: unknown): Checked {
  const value = typeof typed === "string" ? typed.replace(/\s+/g, " ").trim() : "";
  if ([...value].length > MAX_TITLE_LENGTH) {
    return { ok: false, error: `At most ${MAX_TITLE_LENGTH} characters.` };
  }
  return { ok: true, value };
}

/**
 * An editor's address, in lowercase as it's stored. This only catches typing
 * mistakes: whether it's really someone's shows when they sign in with it.
 */
export function checkEmail(typed: unknown): Checked {
  const value = typeof typed === "string" ? typed.trim().toLowerCase() : "";
  if (value === "") return { ok: false, error: "Type an email address." };
  if (value.length > MAX_EMAIL_LENGTH || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>".]+$/.test(value)) {
    return { ok: false, error: "That isn't an email address." };
  }
  return { ok: true, value };
}

/** Did they type this board's address? Capitals and a "/" in front are fine. */
export const isAddressOf = (slug: string, typed: unknown): boolean =>
  typeof typed === "string" && typed.trim().toLowerCase().replace(/^\//, "") === slug;
