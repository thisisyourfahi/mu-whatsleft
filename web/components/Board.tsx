"use client";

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
};

/**
 * A thread's board: header (title + "N left"), the card grid in deadline
 * order, and a footer.
 *
 * - Tasks disappear by themselves 24 h after their deadline, even while the
 *   page stays open.
 * - "N left" counts tasks this visitor hasn't ticked. Ticks live in this
 *   browser, which the server can't see, so the count starts at the full
 *   number and drops to the real one right after the page loads.
 */
export function Board({ threadKey, title, tasks }: Props) {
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

      {/* Placeholder: these become real links in T4.1 (sign-in) and T6.1 (report). */}
      <footer className="mt-auto pt-16 text-sm">
        <p className="rounded-note bg-paper/80 px-3 py-1 opacity-80">
          sign in to sync ticks · report
        </p>
      </footer>
    </div>
  );
}
