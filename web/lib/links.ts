/*
 * Links inside a task's description, which is otherwise plain text.
 *
 * Anyone can make a board, so a link must never look like it goes somewhere
 * else: its label is worked out from where it really leads, and always has the
 * whole site name.
 */

export type Link = { href: string; label: string };

/** A longer label is cut, unless the site's name alone is longer. */
export const MAX_LABEL_LENGTH = 28;

const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"“”]+/gi;

/** Text with its links picked out: "See www.a.com." → ["See ", {…}, "."] */
export function splitLinks(text: string): (string | Link)[] {
  const parts: (string | Link)[] = [];
  let done = 0;
  for (const match of text.matchAll(LINK)) {
    const typed = withoutEnding(match[0]);
    const link = toLink(typed);
    if (!link) continue;
    if (match.index > done) parts.push(text.slice(done, match.index));
    parts.push(link);
    done = match.index + typed.length;
  }
  if (done < text.length) parts.push(text.slice(done));
  return parts;
}

/** Punctuation after a link belongs to the sentence: "(see www.a.com)." */
function withoutEnding(typed: string): string {
  const shorter = typed.replace(/[.,;:!?'’*।…]+$/, "");
  const next = shorter.endsWith(")") && !shorter.includes("(") ? shorter.slice(0, -1) : shorter;
  return next === typed ? typed : withoutEnding(next);
}

function toLink(typed: string): Link | null {
  const address = /^www\./i.test(typed) ? `https://${typed}` : typed;
  if (!URL.canParse(address)) return null;
  const url = new URL(address);
  if (!url.hostname.includes(".")) return null;

  // `host` leaves out a name before an "@", as in https://google.com@evil.com
  const site = url.host.replace(/^www\./, "");
  const rest = url.pathname + url.search + url.hash;
  const full = rest === "/" ? site : site + rest;
  const length = Math.max(MAX_LABEL_LENGTH, site.length + 1);
  return { href: url.href, label: full.length > length ? `${full.slice(0, length - 1)}…` : full };
}
