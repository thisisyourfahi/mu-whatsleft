import "server-only";
import { getDb } from "./db";

type LimitDoc = { _id: string; count: number; expiresAt: Date };

const currentWindow = (windowMs: number) => Math.floor(Date.now() / windowMs);
const countId = (what: string, window: number) => `${what}:${window}`;

/**
 * Counts one use of `what` (e.g. "edit:<user id>") and says whether it's still
 * within `max` per `windowMs`.
 *
 * Counted in the database, because the site runs on several servers at once
 * that don't share memory. MongoDB deletes old counts by itself (the index on
 * expiresAt in lib/db-schema.ts).
 */
export async function withinLimit(what: string, max: number, windowMs: number): Promise<boolean> {
  const window = currentWindow(windowMs);
  const doc = await getDb()
    .collection<LimitDoc>("limits")
    .findOneAndUpdate(
      { _id: countId(what, window) },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((window + 1) * windowMs) } },
      { upsert: true, returnDocument: "after" },
    );
  return (doc?.count ?? 1) <= max;
}

/** Forget every use of `what` in this window, when it came to nothing. */
export async function undoCount(what: string, windowMs: number): Promise<void> {
  await getDb()
    .collection<LimitDoc>("limits")
    .deleteOne({ _id: countId(what, currentWindow(windowMs)) });
}
