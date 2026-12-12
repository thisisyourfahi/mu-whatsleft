// Adds (or refreshes) a sample thread at /60a-3.1, so there's something real
// to look at before people can create threads.
//
//   npm run db:seed           add it, or reset its tasks and deadlines
//   npm run db:seed:remove    delete it and free the address
//
// It only ever touches a thread owned by SAMPLE_OWNER. Real owners have
// sign-in IDs, so a real thread at the same address is never changed.

import { MongoServerError } from "mongodb";
import { ensureIndexes } from "../lib/db-schema.ts";
import { pickLook, type Span } from "../lib/look.ts";
import { seededRandom } from "../lib/random.ts";
import type { Task } from "../lib/task.ts";
import type { TaskDoc, ThreadDoc } from "../lib/threads.ts";
import { dhakaToUtc, utcToDhaka } from "../lib/time.ts";
import { withDb } from "./with-db.mts";

const SLUG = "60a-3.1";
const SAMPLE_OWNER = "sample";

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const now = new Date();

/** `hours` from now, on a whole minute. */
const inHours = (hours: number) => new Date(Math.floor((now.getTime() + hours * HOUR) / 60000) * 60000);

/** `days` from today at a Bangladesh clock time, like a real exam or class. */
const onDay = (days: number, time: string) =>
  dhakaToUtc(utcToDhaka(new Date(now.getTime() + days * DAY)).date, time);

type Sample = Omit<Task, "id" | "look">;

// In creation order, which is what pickLook's no-repeat rule follows.
const SAMPLES: Sample[] = [
  { title: "Final Exam", type: "exam", course: "CSE 331", description: "Full syllabus. Arrive 15 minutes early with your ID card.", dueAt: onDay(12, "10:00") },
  { title: "Assignment 2", type: "assignment", course: "CSE 332", description: "Exercises 3 to 9. Handwritten, submit in class.", dueAt: inHours(3) },
  { title: "CT 1", type: "ct", course: "CSE 333", description: "Chapters 1–3.", dueAt: inHours(-2) },
  { title: "Old quiz (should be hidden)", type: "quiz", course: "CSE 331", dueAt: inHours(-48) },
  { title: "Quiz 2", type: "quiz", course: "CSE 331", description: "20 minutes, at the start of class.", dueAt: onDay(1, "11:30") },
  { title: "Lab report: compare three sorting algorithms on large inputs", type: "assignment", course: "CSE 332", description: "Time each algorithm on 1,000, 10,000 and 100,000 numbers.\nOne table, one chart, at most two pages.", dueAt: onDay(3, "23:59") },
  { title: "Project demo", type: "project", course: "CSE 334", description: "10-minute demo, then questions. The whole team must attend.", dueAt: onDay(6, "14:00") },
  { title: "CT 2", type: "ct", course: "CSE 333", description: "Chapters 4–6. Bring a calculator.", dueAt: onDay(4, "09:30") },
  { title: "Viva", dueAt: onDay(8, "12:00") },
  { title: "Project report", type: "project", course: "CSE 334", dueAt: onDay(10, "23:59") },
];

function sampleTasks(): TaskDoc[] {
  const random = seededRandom(60); // same card sizes on every run
  const recent: Span[] = [];
  return SAMPLES.map((sample, i) => {
    const look = pickLook(recent, random);
    recent.push(look);
    return {
      // Fixed IDs, so your ticks survive a refresh of the sample.
      id: `sample-${String(i + 1).padStart(2, "0")}`,
      ...sample,
      look,
      createdBy: SAMPLE_OWNER,
      createdAt: now,
      updatedAt: now,
    };
  });
}

await withDb(async (db) => {
  const threads = db.collection<ThreadDoc>("threads");
  const sample = { slug: SLUG, ownerId: SAMPLE_OWNER };

  if (process.argv.includes("--remove")) {
    const { deletedCount } = await threads.deleteOne(sample);
    console.log(deletedCount ? `Removed the sample thread /${SLUG}.` : "There was no sample thread.");
    return;
  }

  await ensureIndexes(db);
  try {
    // If a real person owns this address, the filter doesn't match, the
    // upsert tries to insert, and the unique slug index refuses it.
    await threads.updateOne(
      sample,
      {
        $set: { title: "60A · 3.1", editorEmails: [], tasks: sampleTasks(), updatedAt: now },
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
  console.log(`Sample thread ready at /${SLUG} with ${SAMPLES.length} tasks.`);
});
