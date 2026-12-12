// Puts CSE 60A's real pending tasks at /cse-60-a-3.3, until threads can be
// created and edited on the site itself (T4.3 and T5.3).
//
//   npm run db:seed           add the thread, or reset it to the list below
//   npm run db:seed:remove    delete it and free the address
//
// To change a task, edit TASKS and run db:seed again. It only ever touches a
// thread owned by SEED_OWNER. Real owners have sign-in IDs, so a thread someone
// made themselves at the same address is never changed.

import { MongoServerError } from "mongodb";
import { ensureIndexes } from "../lib/db-schema.ts";
import { pickLook, type Span } from "../lib/look.ts";
import { seededRandom } from "../lib/random.ts";
import type { Task } from "../lib/task.ts";
import type { TaskDoc, ThreadDoc } from "../lib/threads.ts";
import { dhakaToUtc } from "../lib/time.ts";
import { withDb } from "./with-db.mts";

const SLUG = "cse-60-a-3.3";
const TITLE = "60A · 3.3";
const SEED_OWNER = "sample";

type SeedTask = Omit<Task, "look">;

// Dates are from the batch's list. It gave no times, so: class tests at
// 10:00 AM, everything else at 11:59 PM (Bangladesh time).
// Keep each `id` when editing: visitors' ticks are saved under it.
const TASKS: SeedTask[] = [
  { id: "ai-ct", title: "AI CT", type: "ct", course: "AI 421", dueAt: dhakaToUtc("2026-12-15", "10:00") },
  { id: "toc-ct", title: "TOC CT", type: "ct", course: "TOC 327", dueAt: dhakaToUtc("2026-12-14", "10:00") },
  { id: "ai-toc-handwritten", title: "AI/TOC handwritten assignment", type: "assignment", course: "AI 421 / TOC 327", dueAt: dhakaToUtc("2026-12-16", "23:59") },
  { id: "sedp-assignment", title: "SEDP assignment submission", type: "assignment", course: "SEDP 417", dueAt: dhakaToUtc("2026-12-12", "23:59") },
  { id: "ai-lab-individual", title: "AI Lab individual project", type: "project", course: "AI Lab", dueAt: dhakaToUtc("2026-12-20", "23:59") },
  { id: "ai-lab-group", title: "AI Lab group project", type: "project", course: "AI Lab", dueAt: dhakaToUtc("2026-12-20", "23:59") },
  { id: "web-project", title: "Web project", type: "project", course: "Web", dueAt: dhakaToUtc("2026-12-20", "23:59") },
];

function taskDocs(now: Date): TaskDoc[] {
  const random = seededRandom(60); // same card sizes on every run
  const recent: Span[] = [];
  return TASKS.map((task) => {
    const look = pickLook(recent, random);
    recent.push(look);
    return { ...task, look, createdBy: SEED_OWNER, createdAt: now, updatedAt: now };
  });
}

await withDb(async (db) => {
  const threads = db.collection<ThreadDoc>("threads");
  const seeded = { slug: SLUG, ownerId: SEED_OWNER };

  if (process.argv.includes("--remove")) {
    const { deletedCount } = await threads.deleteOne(seeded);
    console.log(deletedCount ? `Removed /${SLUG}.` : `There was no seeded thread at /${SLUG}.`);
    return;
  }

  await ensureIndexes(db);
  const now = new Date();
  try {
    // If someone made their own thread at this address, the filter doesn't
    // match, the upsert tries to insert, and the unique index refuses it.
    await threads.updateOne(
      seeded,
      {
        $set: { title: TITLE, editorEmails: [], tasks: taskDocs(now), updatedAt: now },
        $inc: { version: 1 },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true },
    );
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new Error(`/${SLUG} belongs to a real person. Nothing was changed.`);
    }
    throw error;
  }
  console.log(`Thread ready at /${SLUG} with ${TASKS.length} tasks.`);
});
