import "server-only";
import { MongoServerError, type ClientSession } from "mongodb";
import { io } from "next/cache";
import type { CurrentUser } from "./auth";
import { getDb, getMongoClient } from "./db";
import { can, roleFor, verifiedEmail, type Action } from "./permissions";
import type { TicksDoc } from "./save-ticks";
import { isAddressOf, MAX_EDITORS } from "./settings-fields";
import { toThreadId, type ArchiveDoc, type ThreadDoc } from "./threads";
import { utcToDhaka } from "./time";

/*
 * A board's settings: its title, its editors, archiving and deleting it. Every function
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
  canArchive: boolean;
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
      canArchive: can(role, "archiveThread"),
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

/** Do several writes as one: if something fails halfway, the database undoes them all. */
export const allOrNothing = <T>(work: (session: ClientSession) => Promise<T>): Promise<T> =>
  getMongoClient().withSession((session) => session.withTransaction(() => work(session)));

/** The same address is archived at most this often in one year. */
const MAX_SAME_NAME = 20;

/**
 * Move a board to the archive, which frees its address. The archive's own
 * address is the old one plus the year ("cse-60-a-3.3-2026"), and "-2", "-3" …
 * if that's taken. It keeps the board's _id, so everyone's ticks still match.
 */
export const archiveThread = (person: CurrentUser, threadKey: unknown) =>
  ifAllowed(person, threadKey, "archiveThread", async ({ _id }): Promise<{ archiveSlug: string } | Refusal> => {
    const archivedAt = new Date();
    const year = utcToDhaka(archivedAt).date.slice(0, 4);

    const moveTo = (suffix: string) =>
      allOrNothing(async (session) => {
        // Taken out and copied in one step, so an edit made a moment ago is in
        // the copy, and of two people archiving at once only one succeeds.
        const thread = await threads().findOneAndDelete({ _id }, { session });
        if (!thread) return "no-thread";
        const archiveSlug = `${thread.slug}-${year}${suffix}`;
        await getDb()
          .collection<ArchiveDoc>("archives")
          .insertOne(
            {
              _id,
              archiveSlug,
              originalSlug: thread.slug,
              ...(thread.title ? { title: thread.title } : {}),
              ownerId: thread.ownerId,
              editorEmails: thread.editorEmails,
              tasks: thread.tasks,
              ...(thread.views ? { views: thread.views } : {}),
              archivedAt,
            },
            { session },
          );
        return { archiveSlug };
      });

    for (let n = 1; ; n++) {
      try {
        return await moveTo(n === 1 ? "" : `-${n}`);
      } catch (error) {
        // 11000: that address is taken. The thread is back where it was.
        const isTaken = error instanceof MongoServerError && error.code === 11000;
        if (!isTaken || n === MAX_SAME_NAME) throw error;
      }
    }
  });

/** Delete a board and everyone's ticks for it, for good. */
export const deleteThread = (person: CurrentUser, threadKey: unknown, typedAddress: unknown) =>
  ifAllowed(person, threadKey, "deleteThread", async ({ _id, slug }): Promise<SettingsOutcome> => {
    if (!isAddressOf(slug, typedAddress)) return "not-confirmed";
    await allOrNothing(async (session) => {
      await threads().deleteOne({ _id }, { session });
      await getDb()
        .collection<TicksDoc>("ticks")
        .deleteMany({ threadKey: _id.toHexString() }, { session });
    });
    return "done";
  });
