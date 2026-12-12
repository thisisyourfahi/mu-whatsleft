import "server-only";
import type { ObjectId } from "mongodb";
import { nanoid } from "nanoid";
import type { CurrentUser } from "./auth";
import { getDb } from "./db";
import { pickLook } from "./look";
import { can, roleFor } from "./permissions";
import type { NewTask, TaskChanges } from "./task-fields";
import { toThreadId, type TaskDoc, type ThreadDoc } from "./threads";

/*
 * Changing a thread's tasks. Every function here checks for itself that this
 * person may edit this thread. The caller has checked the fields
 * (lib/task-fields.ts) and that `taskId` is text.
 *
 * Every write adds 1 to the thread's version, which is how open boards notice.
 * Each is a single database step that touches only what changed, so two people
 * editing at once only overwrite each other on the same field of the same
 * task (there the last one wins: checkpoint 3).
 */

export const MAX_TASKS_PER_THREAD = 100;

export type Outcome =
  | "done"
  | "not-allowed"
  /** The thread was deleted or archived. */
  | "no-thread"
  /** Someone deleted the task. */
  | "no-task"
  | "full";

type Loaded = Pick<ThreadDoc, "_id" | "ownerId" | "editorEmails"> & {
  tasks: Pick<TaskDoc, "id" | "look">[];
};

const threads = () => getDb().collection<ThreadDoc>("threads");

/** Load a thread and do `work` with it, if this person may edit it. */
async function ifEditor(
  person: CurrentUser,
  threadKey: unknown,
  work: (thread: Loaded) => Promise<Outcome>,
): Promise<Outcome> {
  const _id = toThreadId(threadKey);
  const thread =
    _id &&
    (await threads().findOne<Loaded>(
      { _id },
      { projection: { ownerId: 1, editorEmails: 1, "tasks.id": 1, "tasks.look": 1 } },
    ));
  if (!thread) return "no-thread";
  if (!can(roleFor(thread, person), "editTasks")) return "not-allowed";
  return work(thread);
}

export const addTask = (person: CurrentUser, threadKey: unknown, task: NewTask) =>
  ifEditor(person, threadKey, async ({ _id, tasks }) => {
    const now = new Date();
    const { matchedCount } = await threads().updateOne(
      // Only while there's no 100th task, even if several are added at once.
      { _id, [`tasks.${MAX_TASKS_PER_THREAD - 1}`]: { $exists: false } },
      {
        $push: {
          tasks: {
            ...task,
            id: nanoid(),
            look: pickLook(tasks.map((t) => t.look)), // stored oldest first
            createdBy: person.id,
            createdAt: now,
            updatedAt: now,
          },
        },
        $inc: { version: 1 },
        $set: { updatedAt: now },
      },
    );
    return matchedCount ? "done" : "full";
  });

export const changeTask = (
  person: CurrentUser,
  threadKey: unknown,
  taskId: string,
  changes: TaskChanges,
) =>
  ifEditor(person, threadKey, async ({ _id }) => {
    const entries = Object.entries(changes).filter(([, value]) => value !== undefined);
    if (entries.length === 0) return "done";
    return setOnTask(
      _id,
      taskId,
      Object.fromEntries(entries.filter(([, value]) => value !== null)),
      entries.filter(([, value]) => value === null).map(([field]) => field),
    );
  });

/** Give a card another size: never its own, nor those of the two before it. */
export const shuffleLook = (person: CurrentUser, threadKey: unknown, taskId: string) =>
  ifEditor(person, threadKey, async ({ _id, tasks }) => {
    const index = tasks.findIndex((t) => t.id === taskId);
    if (index === -1) return "no-task";
    const look = pickLook(tasks.slice(Math.max(0, index - 2), index + 1).map((t) => t.look));
    return setOnTask(_id, taskId, { look });
  });

/** Someone else having deleted it already is fine too. */
export const deleteTask = (person: CurrentUser, threadKey: unknown, taskId: string) =>
  ifEditor(person, threadKey, async ({ _id }) => {
    await threads().updateOne(
      { _id, "tasks.id": taskId },
      {
        $pull: { tasks: { id: taskId } },
        $inc: { version: 1 },
        $set: { updatedAt: new Date() },
      },
    );
    return "done";
  });

async function setOnTask(
  _id: ObjectId,
  taskId: string,
  values: Partial<TaskDoc>,
  emptied: string[] = [],
): Promise<Outcome> {
  const now = new Date();
  // "$" is the task that matched the filter.
  const onTask = (fields: object) =>
    Object.fromEntries(Object.entries(fields).map(([name, value]) => [`tasks.$.${name}`, value]));
  const { matchedCount } = await threads().updateOne(
    { _id, "tasks.id": taskId },
    {
      $set: { ...onTask({ ...values, updatedAt: now }), updatedAt: now },
      ...(emptied.length > 0
        ? { $unset: onTask(Object.fromEntries(emptied.map((name) => [name, ""]))) }
        : {}),
      $inc: { version: 1 },
    },
  );
  return matchedCount ? "done" : "no-task";
}
