"use client";

import type { ReactNode } from "react";
import { countLeft, visibleTasks } from "@/lib/board";
import type { Task } from "@/lib/task";
import { isPastDue } from "@/lib/time";
import { TaskCard } from "./TaskCard";
import { useNow } from "./useNow";
import { useTicks } from "./useTicks";

type Props = {
  /** Which thread's ticks to use (stable per thread). */
  threadKey: string;
  /** Shown in the header, e.g. "60A · 3.1". */
  title: string;
  tasks: readonly Task[];
  /** Shown instead of cards when there are none. */
  emptyNote?: string;
  /** Small print under the cards: the sign-in link (and "report" from T6.1). */
  footer?: ReactNode;
};

/**
 * A thread's board: header (title + "N left"), the card grid in deadline
 * order, and a footer.
 *
 * - Tasks disappear by themselves 24 h after their deadline, even while the
 *   page stays open.
 * - "N left" counts tasks this visitor hasn't ticked. The board shows this
 *   browser's copy of the ticks, which the server can't see, so the count
 *   starts at the full number and drops to the real one right after the page
 *   loads.
 */
export function Board({ threadKey, title, tasks, emptyNote, footer }: Props) {
  const now = useNow();
  const shown = visibleTasks(tasks, now);
  const { ticked, toggle } = useTicks(
    threadKey,
    shown.map((t) => t.id),
  );
  const left = countLeft(shown, ticked);

  return (
    <div className="flex w-full flex-1 flex-col items-center">
      <header className="flex flex-col items-center gap-4">
        <h1 className="-rotate-2 rounded-note bg-paper px-6 py-3 text-center text-3xl font-bold tracking-tight shadow-pinned sm:text-5xl">
          {title}
        </h1>
        <p
          className="rotate-1 rounded-note bg-paper/90 px-4 py-1.5 text-lg font-bold shadow-pinned"
          aria-live="polite"
        >
          {left} left
        </p>
      </header>

      <ol className="card-grid mt-10 w-full max-w-[1400px]">
        {shown.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            ticked={ticked.has(task.id)}
            onToggleTick={() => toggle(task.id)}
            pastDue={now !== null && isPastDue(task.dueAt, now)}
          />
        ))}
      </ol>

      {shown.length === 0 && emptyNote && (
        <p className="rounded-note bg-paper px-6 py-4 text-lg shadow-pinned">{emptyNote}</p>
      )}

      {footer &&<footer className="mt-auto pt-16 text-sm">{footer}</footer>}
    </div>
  );
}
