import "server-only";
import { io } from "next/cache";
import type { CurrentUser } from "./auth";
import { getDb, getMongoClient } from "./db";
import { can, roleFor, verifiedEmail, type Action } from "./permissions";
import type { TicksDoc } from "./save-ticks";
import { isAddressOf, MAX_EDITORS } from "./settings-fields";
import { toThreadId, type ThreadDoc } from "./threads";

/*
 * A board's settings: its title, its editors, and deleting it. Every function
 * here checks for itself that this person may do this to this thread. The
 * caller has checked the values (lib/settings-fields.ts).
 *
 * Every write adds 1 to the thread's version, which is how open boards notice:
 * a new editor with the board open gets "Edit board" within seconds.
 */

export type Settings = {
  slug: string;
  title: string;
  editors: string[];
  /** This person's address if it's the list that lets them edit. */
  yourEmail: string | null;
  canDelete: boolean;
  /** Including those no longer shown. */
  tasks: number;
};

type Refusal =
  | "not-allowed"
  /** The thread was deleted or archived. */
  | "no-thread";
export type SettingsOutcome =
  | "done"
  | Refusal
  | "editors-full"
  /** The creator can edit anyway. */
  | "own-email"
  /** The address typed to confirm deleting isn't this board's. */
  | "not-confirmed";

const threads = () => getDb().collection<ThreadDoc>("threads");

/** Load a thread and do `work` with it, if this person may do this to it. */
async function ifAllowed<T>(
  person: CurrentUser,
  threadKey: unknown,
  action: Action,
  work: (thread: ThreadDoc) => Promise<T>,
): Promise<T | Refusal> {
  const _id = toThreadId(threadKey);
  const thread = _id && (await threads().findOne({ _id }));
  if (!thread) return "no-thread";
  if (!can(roleFor(thread, person), action)) return "not-allowed";
  return work(thread);
}

/**
 * What the settings panel shows. The only place that hands out editors'
 * addresses, and only to people who may edit the board. They never get the
 * creator's.
 */
export async function getSettings(person: CurrentUser, threadKey: unknown): Promise<Settings | Refusal> {
  await io(); // see lib/threads.ts
  return ifAllowed(person, threadKey, "changeSettings", async (thread) => {
    const role = roleFor(thread, person);
    return {
      slug: thread.slug,
      title: thread.title ?? "",
      editors: thread.editorEmails,
      yourEmail: role === "editor" ? verifiedEmail(person) : null,
      canDelete: can(role, "deleteThread"),
      tasks: thread.tasks.length,
    };
  });
}

/** An empty title removes it: the board is named after its address again. */
export const renameThread = (person: CurrentUser, threadKey: unknown, title: string) =>
  ifAllowed(person, threadKey, "changeSettings", async ({ _id }): Promise<SettingsOutcome> => {
    const updatedAt = new Date();
    const { matchedCount } = await threads().updateOne(
      { _id },
      {
        ...(title ? { $set: { title, updatedAt } } : { $set: { updatedAt }, $unset: { title: "" } }),
        $inc: { version: 1 },
      },
    );
    return matchedCount ? "done" : "no-thread";
  });

/** Adding someone who's already an editor is fine. `email` is in lowercase. */
export const addEditor = (person: CurrentUser, threadKey: unknown, email: string) =>
  ifAllowed(person, threadKey, "changeSettings", async ({ _id, ownerId }): Promise<SettingsOutcome> => {
    if (ownerId === person.id && email === person.email.toLowerCase()) return "own-email";
    const { matchedCount } = await threads().updateOne(
      // Only while there's room, even if several are added at once.
      { _id, $or: [{ editorEmails: email }, { [`editorEmails.${MAX_EDITORS - 1}`]: { $exists: false } }] },
      { $addToSet: { editorEmails: email }, $set: { updatedAt: new Date() }, $inc: { version: 1 } },
    );
    return matchedCount ? "done" : "editors-full";
  });

/** Someone else having removed them already is fine too. */
export const removeEditor = (person: CurrentUser, threadKey: unknown, email: string) =>
  ifAllowed(person, threadKey, "changeSettings", async ({ _id }): Promise<SettingsOutcome> => {
    const { matchedCount } = await threads().updateOne(
      { _id },
      { $pull: { editorEmails: email }, $set: { updatedAt: new Date() }, $inc: { version: 1 } },
    );
    return matchedCount ? "done" : "no-thread";
  });

/**
 * Delete a board and everyone's ticks for it, for good. Both or neither: if
 * something fails halfway, the database undoes the first half.
 */
export const deleteThread = (person: CurrentUser, threadKey: unknown, typedAddress: unknown) =>
  ifAllowed(person, threadKey, "deleteThread", async ({ _id, slug }): Promise<SettingsOutcome> => {
    if (!isAddressOf(slug, typedAddress)) return "not-confirmed";
    await getMongoClient().withSession((session) =>
      session.withTransaction(async () => {
        await threads().deleteOne({ _id }, { session });
        await getDb()
          .collection<TicksDoc>("ticks")
          .deleteMany({ threadKey: _id.toHexString() }, { session });
      }),
    );
    return "done";
  });
