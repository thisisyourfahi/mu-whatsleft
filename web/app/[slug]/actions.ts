"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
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
import { checkReason } from "@/lib/report-fields";
import { REPORTS_PER_HOUR, reportThread, type ReportOutcome } from "@/lib/report-thread";
import { checkEmail, checkTitle, MAX_EDITORS } from "@/lib/settings-fields";
import { checkNewTask, checkTaskChanges, type TaskErrors } from "@/lib/task-fields";
import {
  addEditor,
  archiveThread,
  deleteThread,
  getSettings,
  removeEditor,
  renameThread,
  type Settings,
  type SettingsOutcome,
} from "@/lib/thread-settings";
import { isValidTickId } from "@/lib/ticks";

/*
 * What people do on a board: editing it, and reporting it. Anyone can send these requests without using our
 * page, with anything in them, so nothing that comes in is trusted.
 */

export type EditResult =
  | {
      ok: true;
      /** The board isn't at this address any more: go here instead. */
      goTo?: string;
    }
  | {
      ok: false;
      errors?: TaskErrors;
      /** Something about the edit as a whole. */
      message?: string;
    };

const EDITS_PER_MINUTE = 60;

const SIGNED_OUT = "You're signed out. Sign in to edit.";

const MESSAGES: Record<Exclude<Outcome | SettingsOutcome, "done">, string> = {
  "not-allowed": "You can't edit this board.",
  "no-thread": "This board isn't here any more.",
  "no-task": "Someone deleted this task in the meantime.",
  full: `This board has ${MAX_TASKS_PER_THREAD} tasks, which is the most it can hold. Delete some old ones first.`,
  "editors-full": `A board can have ${MAX_EDITORS} editors at most. Remove someone first.`,
  "own-email": "That's you. You made this board, so you can already edit it.",
  "not-confirmed": "That isn't this board's address.",
};

/**
 * What every edit has in common. Shows the result on the editor's own board at
 * once, unless they're about to leave it.
 */
async function edit(
  work: (person: CurrentUser) => Promise<Outcome | SettingsOutcome | { goTo: string }>,
): Promise<EditResult> {
  const person = await getCurrentUser();
  if (!person) return { ok: false, message: SIGNED_OUT };
  let outcome: Awaited<ReturnType<typeof work>>;
  try {
    if (!(await withinLimit(`edit:${person.id}`, EDITS_PER_MINUTE, 60_000))) {
      return { ok: false, message: "That's a lot of edits at once. Try again in a minute." };
    }
    outcome = await work(person);
  } catch (error) {
    console.error("Couldn't save an edit:", error);
    return { ok: false, message: "That didn't work. Please try again in a moment." };
  }
  if (typeof outcome === "object") return { ok: true, goTo: outcome.goTo };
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

/* ───────────── Settings ───────────── */

/** Asked for only when the panel opens, so editors' addresses aren't part of any page. */
export async function loadSettingsAction(
  threadKey: string,
): Promise<{ ok: true; settings: Settings } | { ok: false; message: string }> {
  const person = await getCurrentUser();
  if (!person) return { ok: false, message: SIGNED_OUT };
  try {
    const settings = await getSettings(person, threadKey);
    return typeof settings === "string"
      ? { ok: false, message: MESSAGES[settings] }
      : { ok: true, settings };
  } catch (error) {
    console.error("Couldn't load a board's settings:", error);
    return { ok: false, message: "The settings couldn't be loaded. Please try again in a moment." };
  }
}

export async function renameThreadAction(threadKey: string, title: string): Promise<EditResult> {
  const checked = checkTitle(title);
  if (!checked.ok) return { ok: false, message: checked.error };
  return edit((person) => renameThread(person, threadKey, checked.value));
}

export async function addEditorAction(threadKey: string, email: string): Promise<EditResult> {
  const checked = checkEmail(email);
  if (!checked.ok) return { ok: false, message: checked.error };
  return edit((person) => addEditor(person, threadKey, checked.value));
}

export async function removeEditorAction(threadKey: string, email: string): Promise<EditResult> {
  const checked = checkEmail(email);
  if (!checked.ok) return { ok: false, message: checked.error };
  return edit((person) => removeEditor(person, threadKey, checked.value));
}

export async function archiveThreadAction(threadKey: string): Promise<EditResult> {
  return edit(async (person) => {
    const outcome = await archiveThread(person, threadKey);
    return typeof outcome === "object" ? { goTo: `/archive/${outcome.archiveSlug}` } : outcome;
  });
}

/** `typedAddress` is what the person typed to confirm. */
export async function deleteThreadAction(threadKey: string, typedAddress: string): Promise<EditResult> {
  return edit(async (person) => {
    const outcome = await deleteThread(person, threadKey, typedAddress);
    return outcome === "done" ? { goTo: "/" } : outcome;
  });
}

/* ───────────── Reporting (also used by archives) ───────────── */

const REPORT_MESSAGES: Record<Exclude<ReportOutcome, "done">, string> = {
  duplicate: "You've already reported this board. We'll look at it.",
  "too-many": `That's ${REPORTS_PER_HOUR} reports within an hour, which is the most we take. Try again later.`,
  "not-allowed": "You're an admin, so you can deal with this board yourself.",
  "no-thread": "This board isn't here any more.",
};

/**
 * Anyone may report a board. `named` is whether the panel said that their
 * account goes with it; someone who signed in elsewhere since wasn't told.
 */
export async function reportThreadAction(
  threadKey: string,
  reason: string,
  named: boolean,
): Promise<EditResult> {
  const checked = checkReason(reason);
  if (!checked.ok) return { ok: false, message: checked.error };
  const person = await getCurrentUser();
  // Vercel sets this header itself, so a visitor can't make one up.
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || null;
  try {
    const outcome = await reportThread({ person, ip, named: named === true }, threadKey, checked.value);
    return outcome === "done" ? { ok: true } : { ok: false, message: REPORT_MESSAGES[outcome] };
  } catch (error) {
    console.error("Couldn't save a report:", error);
    return { ok: false, message: "That didn't work. Please try again in a moment." };
  }
}
