import "server-only";
import { ObjectId } from "mongodb";
import { io } from "next/cache";
import { getDb } from "./db";
import type { ArchiveDoc, ThreadDoc } from "./threads";
import type { TickChanges } from "./ticks";

/*
 * Ticks saved in someone's account. They're private: only ever call this for
 * the signed-in person themselves, not even for a thread's creator.
 */

export type TicksDoc = {
  userId: string;
  /** The thread's _id, which archiving keeps. */
  threadKey: string;
  taskIds: string[];
  updatedAt: Date;
};

/**
 * Save someone's changes to one board's ticks (there may be none) and return
 * all their ticks for it. Null if there's no such thread.
 *
 * Changes say "ticked" or "not ticked", never "the other way round", so one
 * that arrives twice does no harm. They're applied in a single database step,
 * so two devices saving at the same moment don't undo each other. Only tasks
 * that exist on that board are kept; nothing else can be stored here.
 */
export async function saveTicks(
  userId: string,
  threadKey: string,
  { ticked, unticked }: TickChanges,
): Promise<string[] | null> {
  if (!/^[0-9a-f]{24}$/.test(threadKey)) return null;
  await io(); // see lib/threads.ts
  const ticks = getDb().collection<TicksDoc>("ticks");
  const mine = { userId, threadKey };
  const projection = { _id: 0, taskIds: 1 } as const;

  if (ticked.length + unticked.length === 0) {
    return (await ticks.findOne(mine, { projection }))?.taskIds ?? [];
  }

  const onBoard = await taskIdsOf(threadKey);
  if (!onBoard) return null;

  // $literal: an ID starting with "$" must not be read as a command.
  const list = (ids: string[]) => ({ $literal: ids });
  const saved = { $ifNull: ["$taskIds", []] };
  const doc = await ticks.findOneAndUpdate(
    mine,
    [
      {
        $set: {
          taskIds: {
            $setIntersection: [
              { $setUnion: [{ $setDifference: [saved, list(unticked)] }, list(ticked)] },
              list(onBoard),
            ],
          },
          updatedAt: new Date(),
        },
      },
    ],
    { upsert: true, returnDocument: "after", projection },
  );
  return doc?.taskIds ?? [];
}

/** Every task of a thread or archive, including those no longer shown. */
async function taskIdsOf(threadKey: string): Promise<string[] | null> {
  const _id = new ObjectId(threadKey);
  const projection = { "tasks.id": 1 };
  const doc =
    (await getDb().collection<ThreadDoc>("threads").findOne({ _id }, { projection })) ??
    (await getDb().collection<ArchiveDoc>("archives").findOne({ _id }, { projection }));
  return doc && doc.tasks.map((t) => t.id);
}
