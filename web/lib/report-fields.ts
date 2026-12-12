/**
 * What's valid in a report. Used in the browser for quick feedback and on the
 * server, where it counts.
 */

export const MAX_REASON_LENGTH = 300;

type Checked = { ok: true; value: string } | { ok: false; error: string };

export function checkReason(typed: unknown): Checked {
  const value = typeof typed === "string" ? typed.replace(/\r\n?/g, "\n").trim() : "";
  if (value === "") return { ok: false, error: "Say what's wrong, so we know what to look for." };
  if ([...value].length > MAX_REASON_LENGTH) {
    return { ok: false, error: `At most ${MAX_REASON_LENGTH} characters.` };
  }
  return { ok: true, value };
}
