/** Words before a name that aren't the name: "Md. Karim", "S. M. Karim", "Dr Karim". */
const PREFIX = /^(?:\p{L}\p{M}*|(?:\p{L}\.)+\p{L}|মোঃ|মো|md|mst|most|mr|mrs|ms|miss|dr|engr|prof)\.?$/iu;

const MAX_LENGTH = 24;

/**
 * The part of someone's Google name a board shows: "Md. Karim Uddin" → "Karim".
 * Null when there's nothing to show. A name with an @ is an email address,
 * which nobody may see.
 */
export function firstName(fullName: unknown): string | null {
  if (typeof fullName !== "string" || fullName.includes("@")) return null;
  const words = fullName.split(/\s+/).filter((word) => /\p{L}/u.test(word));
  const name = words.find((word) => !PREFIX.test(word)) ?? words[0];
  return name ? [...name].slice(0, MAX_LENGTH).join("") : null;
}
