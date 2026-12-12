import { isExpired } from "./time";

type BoardTask = { id: string; dueAt: Date };

/**
 * The tasks a board shows: sorted by deadline (soonest first), without those
 * that passed more than 24 h ago. With `now` null (on the server, before the
 * browser has a clock) nothing is filtered by time; the server-side query
 * already drops expired tasks (T3.2).
 */
export function visibleTasks<T extends BoardTask>(tasks: readonly T[], now: Date | null): T[] {
  const shown = now === null ? [...tasks] : tasks.filter((t) => !isExpired(t.dueAt, now));
  // Same deadline: keep a stable order by id so every visitor sees the same board.
  return shown.sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime() || a.id.localeCompare(b.id));
}

/**
 * The tasks the board no longer shows, latest first, for edit mode. `tasks` is
 * the board's own list, in which some may have run out since the page loaded;
 * `past` came from the server separately and may be a moment older.
 */
export function pastTasks<T extends BoardTask>(
  tasks: readonly T[],
  past: readonly T[],
  now: Date | null,
): T[] {
  if (now === null) return [];
  const onBoard = new Set(tasks.map((t) => t.id));
  return [...tasks, ...past.filter((t) => !onBoard.has(t.id))]
    .filter((t) => isExpired(t.dueAt, now))
    .sort((a, b) => b.dueAt.getTime() - a.dueAt.getTime() || a.id.localeCompare(b.id));
}

/**
 * "N left": shown tasks this visitor hasn't ticked. Tasks past their deadline
 * ("Time's up") still count until ticked or hidden 24 h later.
 */
export function countLeft(shown: readonly BoardTask[], ticked: ReadonlySet<string>): number {
  return shown.filter((t) => !ticked.has(t.id)).length;
}

/** The count as the board's header says it. A board still waiting for its first task isn't done. */
export const leftNote = (left: number, neverHadTasks = false): string =>
  left === 0 && !neverHadTasks ? "Nothing left. Go sleep." : `${left} left`;
