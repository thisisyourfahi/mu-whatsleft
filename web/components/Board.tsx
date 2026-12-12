"use client";

import { useState, type ReactNode } from "react";
import { countLeft, leftNote, pastTasks, visibleTasks } from "@/lib/board";
import type { Task } from "@/lib/task";
import { isPastDue, timeLeft } from "@/lib/time";
import { AddTaskCard, EditBar, PastTasks, useWhenReady } from "./EditMode";
import { TaskCard } from "./TaskCard";
import { TaskForm } from "./TaskForm";
import { ThreadSettings } from "./ThreadSettings";
import { useNow } from "./useNow";
import { useTicks } from "./useTicks";

type Props = {
  /** Which thread's ticks to use (stable per thread). */
  threadKey: string;
  /** Shown in the header, e.g. "60A · 3.1". */
  title: string;
  tasks: readonly Task[];
  /** Why there are no cards, unless it's because they're all over. */
  emptyNote?: string;
  /** Small print under the cards: BoardFooter. */
  footer?: ReactNode;
  /**
   * For people who may edit this board: the tasks it no longer shows. Null for
   * everyone else. A promise, so the board never waits for the sign-in check.
   */
  past?: Promise<Task[] | null>;
  /**
   * For an archived board: the day it was archived, shown instead of "N left".
   * Its tasks all stay, however long ago they were due.
   */
  archivedOn?: string;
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
 *   loads. With none left it says "Nothing left. Go sleep."
 * - Editors get "Edit board". While editing, a tap on a card opens the form;
 *   flipping and ticking are off.
 */
export function Board({ threadKey, title, tasks, emptyNote, footer, past, archivedOn }: Props) {
  const now = useNow();
  const shown = visibleTasks(tasks, archivedOn ? null : now);
  const { ticked, toggle } = useTicks(
    threadKey,
    shown.map((t) => t.id),
  );
  const neverHadTasks = shown.length === 0 && emptyNote !== undefined;
  const left = leftNote(countLeft(shown, ticked), neverHadTasks);

  const hidden = useWhenReady(past);
  const [wantsToEdit, setWantsToEdit] = useState(false);
  const editing = wantsToEdit && hidden !== null;
  /** What the form is for: a task, a new one, or nothing (closed). */
  const [form, setForm] = useState<{ task: Task | null } | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const courses = [...new Set([...tasks, ...(hidden ?? [])].flatMap((t) => t.course ?? []))].sort();

  return (
    <div className="flex w-full flex-1 flex-col items-center">
      <header className="flex flex-col items-center gap-4">
        <h1 className="-rotate-2 rounded-note bg-paper px-6 py-3 text-center text-3xl font-bold tracking-tight shadow-pinned sm:text-5xl">
          {title}
        </h1>
        <p
          className="rotate-1 rounded-note bg-paper/90 px-4 py-1.5 text-center text-lg font-bold shadow-pinned"
          aria-live="polite"
        >
          {archivedOn ? `Archived ${archivedOn}` : left}
        </p>
        {hidden && (
          <EditBar editing={editing} onChange={setWantsToEdit} onSettings={() => setShowSettings(true)} />
        )}
      </header>

      <ol className="card-grid mt-10 w-full max-w-[1400px]">
        {editing && <AddTaskCard onAdd={() => setForm({ task: null })} />}
        {shown.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            ticked={ticked.has(task.id)}
            onToggleTick={() => toggle(task.id)}
            pastDue={now !== null && isPastDue(task.dueAt, now)}
            left={now && timeLeft(task.dueAt, now)}
            onEdit={editing ? () => setForm({ task }) : undefined}
          />
        ))}
      </ol>

      {neverHadTasks && !editing && (
        <p className="rounded-note bg-paper px-6 py-4 text-lg shadow-pinned">{emptyNote}</p>
      )}

      {editing && <PastTasks tasks={pastTasks(tasks, hidden, now)} onEdit={(task) => setForm({ task })} />}

      {form && <TaskForm threadKey={threadKey} task={form.task} courses={courses} onClose={() => setForm(null)} />}

      {showSettings && <ThreadSettings threadKey={threadKey} onClose={() => setShowSettings(false)} />}

      {footer && <footer className="mt-auto pt-16 text-sm">{footer}</footer>}
    </div>
  );
}
