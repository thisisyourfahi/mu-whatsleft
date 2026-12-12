import "server-only";
import { MongoServerError, ObjectId } from "mongodb";
import { getDb } from "./db";
import { MAX_THREADS_PER_PERSON } from "./new-thread";
import type { ThreadDoc } from "./threads";

/**
 * Add an empty thread. The caller has already checked who's asking and that
 * the slug and title are valid (lib/new-thread.ts).
 *
 * "Taken" comes from the database's unique index, not from looking first:
 * when two people press Create at the same moment, exactly one gets it.
 */
export async function createThread(thread: {
  ownerId: string;
  slug: string;
  title: string | undefined;
}): Promise<"created" | "taken" | "too-many"> {
  const threads = getDb().collection<ThreadDoc>("threads");
  const { ownerId, slug, title } = thread;

  if ((await threads.countDocuments({ ownerId })) >= MAX_THREADS_PER_PERSON) return "too-many";

  const now = new Date();
  try {
    await threads.insertOne({
      _id: new ObjectId(),
      slug,
      ...(title ? { title } : {}),
      ownerId,
      editorEmails: [],
      tasks: [],
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
    return "created";
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) return "taken";
    throw error;
  }
}
