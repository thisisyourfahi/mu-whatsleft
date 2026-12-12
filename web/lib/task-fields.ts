import { TASK_TYPES, type Task, type TaskType } from "./task";
import { dhakaToUtc, utcToDhaka } from "./time";

/**
 * The task form: its fields and what makes them valid. Used in the browser
 * for quick feedback and on the server, where it counts.
 */

export const MAX_NAME_LENGTH = 80;
export const MAX_COURSE_LENGTH = 30;
export const MAX_DESCRIPTION_LENGTH = 500;
/** A later deadline than this is a mistyped year. */
export const MAX_DAYS_AHEAD = 366;

/** As typed: `date` is "YYYY-MM-DD", `time` is "HH:MM", in Bangladesh time. */
export type TaskFields = {
  title: string;
  date: string;
  time: string;
  course: string;
  type: string;
  description: string;
};
export type TaskErrors = Partial<Record<keyof TaskFields, string>>;

export const EMPTY: TaskFields = { title: "", date: "", time: "", course: "", type: "", description: "" };
const FIELD_NAMES = Object.keys(EMPTY) as (keyof TaskFields)[];

/** Ready to save. Only what's there changes; null empties an optional field. */
export type TaskChanges = {
  title?: string;
  dueAt?: Date;
  course?: string | null;
  type?: TaskType | null;
  description?: string | null;
};
export type NewTask = Pick<Task, "title" | "dueAt" | "course" | "type" | "description">;

type Checked<T> = { ok: true; values: T } | { ok: false; errors: TaskErrors };

/** A saved task as the form shows it. */
export const fieldsOf = ({ title, dueAt, course, type, description }: Task): TaskFields => ({
  title,
  ...utcToDhaka(dueAt),
  course: course ?? "",
  type: type ?? "",
  description: description ?? "",
});

/** Only what the editor changed. The date and time go together (see below). */
export function changedFields(before: TaskFields, after: TaskFields): Partial<TaskFields> {
  const changed = Object.fromEntries(
    FIELD_NAMES.filter((name) => after[name] !== before[name]).map((name) => [name, after[name]]),
  );
  if ("date" in changed || "time" in changed) return { ...changed, date: after.date, time: after.time };
  return changed;
}

/** The known fields out of whatever was sent. Anything that isn't text becomes "". */
function readFields(sent: unknown): Partial<TaskFields> {
  if (typeof sent !== "object" || sent === null) return {};
  const fields: Partial<TaskFields> = {};
  for (const name of FIELD_NAMES) {
    if (!Object.hasOwn(sent, name)) continue;
    const value = (sent as Record<string, unknown>)[name];
    fields[name] = typeof value === "string" ? value.slice(0, 5000) : "";
  }
  return fields;
}

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const tooLong = (text: string, max: number) =>
  [...text].length > max ? `At most ${max} characters.` : undefined;

/**
 * Check some of a task's fields, for changing an existing one. A deadline is
 * one thing: changing the date or the time needs both.
 *
 * A deadline that has already passed is allowed; the form asks first.
 */
export function checkTaskChanges(sent: unknown, now = new Date()): Checked<TaskChanges> {
  const fields = readFields(sent);
  const values: TaskChanges = {};
  const errors: TaskErrors = {};

  if (fields.title !== undefined) {
    values.title = oneLine(fields.title);
    errors.title = values.title ? tooLong(values.title, MAX_NAME_LENGTH) : "Give it a name.";
  }

  if (fields.date !== undefined || fields.time !== undefined) {
    const { date = "", time = "" } = fields;
    const dateOnly = toUtc(date, "00:00");
    if (!dateOnly) errors.date = "Choose a date.";
    if (!toUtc("2026-01-01", time)) errors.time = "Choose a time.";
    values.dueAt = toUtc(date, time) ?? undefined;
    if (dateOnly && dateOnly.getTime() > now.getTime() + MAX_DAYS_AHEAD * 24 * 60 * 60 * 1000) {
      errors.date = "That's more than a year away. Check the year.";
    }
  }

  if (fields.course !== undefined) {
    values.course = oneLine(fields.course) || null;
    errors.course = tooLong(values.course ?? "", MAX_COURSE_LENGTH);
  }

  if (fields.type !== undefined) {
    values.type = TASK_TYPES.find((type) => type === fields.type) ?? null;
    if (fields.type && !values.type) errors.type = "Choose a type from the list.";
  }

  if (fields.description !== undefined) {
    values.description = fields.description.replace(/\r\n?/g, "\n").trim() || null;
    errors.description = tooLong(values.description ?? "", MAX_DESCRIPTION_LENGTH);
  }

  for (const name of FIELD_NAMES) if (!errors[name]) delete errors[name];
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, values };
}

/** Check a whole new task. Fields that weren't sent count as left empty. */
export function checkNewTask(sent: unknown, now = new Date()): Checked<NewTask> {
  const checked = checkTaskChanges({ ...EMPTY, ...readFields(sent) }, now);
  if (!checked.ok) return checked;
  const { title, dueAt, course, type, description } = checked.values;
  return {
    ok: true,
    values: {
      title: title!, // present, because every field was checked
      dueAt: dueAt!,
      ...(course ? { course } : {}),
      ...(type ? { type } : {}),
      ...(description ? { description } : {}),
    },
  };
}

function toUtc(date: string, time: string): Date | null {
  try {
    return dhakaToUtc(date, time);
  } catch {
    return null;
  }
}
