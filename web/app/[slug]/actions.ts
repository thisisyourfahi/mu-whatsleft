"use server";

import { refresh } from "next/cache";
import { getCurrentUser, type CurrentUser } from "@/lib/auth";
import {
  addTask,
  changeTask,
  deleteTask,
  MAX_TASKS_PER_THREAD,
  shuffleLook,
  type Outcome,
} from "@/lib/edit-tasks";
import { withinLimit } from "@/lib/limits";
import { checkNewTask, checkTaskChanges, type TaskErrors } from "@/lib/task-fields";
import { isValidTickId } from "@/lib/ticks";

/*
 * What editors do on a board. Anyone can send these requests without using our
 * page, with anything in them, so nothing that comes in is trusted.
 */

export type EditResult =
  | { ok: true }
  | {
      ok: false;
      errors?: TaskErrors;
      /** Something about the edit as a whole. */
      message?: string;
    };

const EDITS_PER_MINUTE = 60;

const MESSAGES: Record<Exclude<Outcome, "done">, string> = {
  "not-allowed": "You can't edit this board.",
  "no-thread": "This board isn't here any more.",
  "no-task": "Someone deleted this task in the meantime.",
  full: `This board has ${MAX_TASKS_PER_THREAD} tasks, which is the most it can hold. Delete some old ones first.`,
};

/** What every edit has in common. Shows the result on the editor's own board at once. */
async function edit(work: (person: CurrentUser) => Promise<Outcome>): Promise<EditResult> {
  const person = await getCurrentUser();
  if (!person) return { ok: false, message: "You're signed out. Sign in to edit." };
  let outcome: Outcome;
  try {
    if (!(await withinLimit(`edit:${person.id}`, EDITS_PER_MINUTE, 60_000))) {
      return { ok: false, message: "That's a lot of edits at once. Try again in a minute." };
    }
    outcome = await work(person);
  } catch (error) {
    console.error("Couldn't save an edit:", error);
    return { ok: false, message: "That didn't work. Please try again in a moment." };
  }
  // Also when it failed: the board they're looking at is out of date then.
  refresh();
  return outcome === "done" ? { ok: true } : { ok: false, message: MESSAGES[outcome] };
}

export async function addTaskAction(threadKey: string, fields: unknown): Promise<EditResult> {
  const checked = checkNewTask(fields);
  if (!checked.ok) return checked;
  return edit((person) => addTask(person, threadKey, checked.values));
}

/** `fields` holds only what the editor changed, so other people's edits stay. */
export async function changeTaskAction(
  threadKey: string,
  taskId: string,
  fields: unknown,
): Promise<EditResult> {
  const checked = checkTaskChanges(fields);
  if (!checked.ok) return checked;
  return editOne(taskId, (person) => changeTask(person, threadKey, taskId, checked.values));
}

export async function shuffleLookAction(threadKey: string, taskId: string): Promise<EditResult> {
  return editOne(taskId, (person) => shuffleLook(person, threadKey, taskId));
}

export async function deleteTaskAction(threadKey: string, taskId: string): Promise<EditResult> {
  return editOne(taskId, (person) => deleteTask(person, threadKey, taskId));
}

/** An ID that isn't text could be a database command in disguise. */
const editOne = async (taskId: unknown, work: (person: CurrentUser) => Promise<Outcome>) =>
  edit(async (person) => (isValidTickId(taskId) ? work(person) : "no-task"));
