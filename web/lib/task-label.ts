import { formatDue } from "./time";

/**
 * How a screen reader says a task's card: "Final Exam, due 21 December,
 * 10:00 AM, 3 days left, not done". `left` is null before there's a clock.
 */
export const taskLabel = (task: { title: string; dueAt: Date }, left: string | null, done: boolean): string =>
  [task.title, `due ${formatDue(task.dueAt).replace(" · ", ", ")}`, left, done ? "done" : "not done"]
    .filter(Boolean)
    .join(", ");
