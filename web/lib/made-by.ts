import "server-only";
import { ObjectId } from "mongodb";
import { io } from "next/cache";
import { getDb } from "./db";
import { firstName } from "./first-name";
import { toThreadId, type ArchiveDoc, type ThreadDoc } from "./threads";

type UserDoc = { _id: ObjectId; name?: string; email: string; emailVerified?: boolean };

export type MadeBy = { creator: string; editors: string[] };

/**
 * The first names of who made a board or archive and who else edits it, for
 * everyone to see. Never an email address, an ID or a full name.
 *
 * Editors are invited by email, so one who hasn't signed in yet has no name
 * and is left out. Null when the creator has no name to show.
 */
export async function getMadeBy(threadKey: string): Promise<MadeBy | null> {
  await io(); // see lib/threads.ts
  const _id = toThreadId(threadKey);
  if (!_id) return null;
  const projection = { ownerId: 1, editorEmails: 1 };
  const board =
    (await getDb().collection<ThreadDoc>("threads").findOne({ _id }, { projection })) ??
    (await getDb().collection<ArchiveDoc>("archives").findOne({ _id }, { projection }));
  if (!board) return null;

  const { ownerId, editorEmails } = board;
  const people = await getDb()
    .collection<UserDoc>("user")
    .find(
      { $or: [...(ObjectId.isValid(ownerId) ? [{ _id: new ObjectId(ownerId) }] : []), { email: { $in: editorEmails } }] },
      { projection: { name: 1, email: 1, emailVerified: 1 } },
    )
    .toArray();

  const isCreator = (person: UserDoc) => person._id.toHexString() === ownerId;
  const creator = firstName(people.find(isCreator)?.name);
  if (!creator) return null;
  return {
    creator,
    // In the order they were invited.
    editors: editorEmails.flatMap((email) => {
      const person = people.find((p) => p.email === email && p.emailVerified === true && !isCreator(p));
      return firstName(person?.name) ?? [];
    }),
  };
}
