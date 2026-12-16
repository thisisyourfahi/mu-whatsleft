import "server-only";
import { getDb } from "./db";
import { toThreadId, type ArchiveDoc, type ThreadDoc } from "./threads";

/**
 * Count one opening of a board or archive, and return the new total, or null
 * if there's no such board. Only a number is kept, nothing about who it was.
 *
 * The one write to a thread that leaves `version` alone: open boards would
 * otherwise all reload whenever someone opens it.
 */
export async function countView(threadKey: unknown): Promise<number | null> {
  const _id = toThreadId(threadKey);
  if (!_id) return null;
  const change = { $inc: { views: 1 } };
  const options = { returnDocument: "after", projection: { views: 1 } } as const;
  const board =
    (await getDb().collection<ThreadDoc>("threads").findOneAndUpdate({ _id }, change, options)) ??
    (await getDb().collection<ArchiveDoc>("archives").findOneAndUpdate({ _id }, change, options));
  return board?.views ?? null;
}
