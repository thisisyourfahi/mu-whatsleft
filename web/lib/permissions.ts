import "server-only";
import type { CurrentUser } from "./auth";
import { env } from "./env";
import type { ThreadDoc } from "./threads";

/*
 * Who may do what. This is the table under "Accounts & roles" in
 * docs/BUILD_PLAN.md, and the only place that decides it: every action checks
 * here again on the server, whatever the page showed.
 */

export type Role = "visitor" | "signed-in" | "editor" | "creator" | "admin";

const MAY = {
  createThread: ["signed-in", "editor", "creator", "admin"],
  /** Add, change and delete tasks, and shuffle a card's size. */
  editTasks: ["editor", "creator", "admin"],
  /** Change the title, invite and remove editors. */
  changeSettings: ["editor", "creator", "admin"],
  archiveThread: ["creator", "admin"],
  deleteThread: ["creator", "admin"],
  /** Admins act on a thread directly instead. */
  reportThread: ["visitor", "signed-in", "editor", "creator"],
  /** See reports, and delete or take over any thread. */
  useAdminPage: ["admin"],
} as const satisfies Record<string, readonly Role[]>;

export type Action = keyof typeof MAY;

export const can = (role: Role, action: Action): boolean =>
  (MAY[action] as readonly Role[]).includes(role);

type Person = Pick<CurrentUser, "id" | "email" | "emailVerified">;

/**
 * Someone's role on a thread (or archive), or on the site as a whole when
 * `thread` is null. `person` comes from getCurrentUser, never from a request.
 */
export function roleFor(
  thread: Pick<ThreadDoc, "ownerId" | "editorEmails"> | null,
  person: Person | null,
): Role {
  if (!person) return "visitor";
  const email = verifiedEmail(person);
  if (email && adminEmails().includes(email)) return "admin";
  if (thread?.ownerId === person.id) return "creator";
  if (email && thread?.editorEmails.includes(email)) return "editor";
  return "signed-in";
}

/**
 * The address to look for among editors and admins (stored in lowercase), or
 * null if Google hasn't verified it: then it may not be this person's.
 */
export const verifiedEmail = ({ email, emailVerified }: Omit<Person, "id">): string | null =>
  emailVerified === true ? email.toLowerCase() : null;

/** Nobody is an admin when the setting is missing or wrong; boards still work. */
function adminEmails(): string[] {
  if (!process.env.ADMIN_EMAILS?.trim()) return [];
  try {
    return env("ADMIN_EMAILS");
  } catch (error) {
    console.error("Nobody is an admin:", error);
    return [];
  }
}
