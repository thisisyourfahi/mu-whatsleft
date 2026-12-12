import { useEffect, useState } from "react";
import type { Task } from "@/lib/task";
import { formatDue } from "@/lib/time";
import { LINK } from "./Sheet";

/*
 * The parts of a board that only its editors see. Hiding them from others is a
 * courtesy, not the lock: the server checks every edit (lib/edit-tasks.ts).
 */

/**
 * What a promise turned into, or null until then. When the promise changes
 * (the page was refreshed), the old value stays until the new one is there, so
 * edit mode doesn't blink on every update.
 */
export function useWhenReady<T>(promise: Promise<T | null> | undefined): T | null {
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    let current = true;
    promise?.then(
      (ready) => {
        if (current) setValue(ready);
      },
      () => {}, // keep what we had
    );
    return () => {
      current = false;
    };
  }, [promise]);
  return value;
}

/** "Edit board", or "editing · settings · done", under the "N left" note. */
export function EditBar({
  editing,
  onChange,
  onSettings,
}: {
  editing: boolean;
  onChange: (editing: boolean) => void;
  onSettings: () => void;
}) {
  return (
    <p className="rounded-note bg-paper/90 px-4 py-1.5 shadow-pinned">
      {editing && (
        <>
          editing &middot;{" "}
          <button type="button" className={LINK} onClick={onSettings}>
            settings
          </button>{" "}
          &middot;{" "}
        </>
      )}
      <button type="button" className={LINK} onClick={() => onChange(!editing)}>
        {editing ? "done" : "Edit board"}
      </button>
    </p>
  );
}

/** The dashed card that comes first in the grid. */
export function AddTaskCard({ onAdd }: { onAdd: () => void }) {
  return (
    <li className="card add-card">
      <button type="button" onClick={onAdd}>
        <span aria-hidden className="text-3xl leading-none">
          +
        </span>
        Add a task
      </button>
    </li>
  );
}

/** Tasks that are over and no longer on the board, so they can get a new date. */
export function PastTasks({ tasks, onEdit }: { tasks: readonly Task[]; onEdit: (task: Task) => void }) {
  const [open, setOpen] = useState(false);
  if (tasks.length === 0) return null;
  return (
    <section className="mt-10 w-full max-w-md rounded-note bg-paper px-6 py-4 shadow-pinned">
      <button type="button" className={LINK} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "hide" : "show"} {tasks.length} past {tasks.length === 1 ? "task" : "tasks"}
      </button>
      {open && (
        <ul className="mt-3 flex flex-col gap-3">
          {tasks.map((task) => (
            <li key={task.id}>
              <button type="button" className={`${LINK} text-left wrap-anywhere`} onClick={() => onEdit(task)}>
                {task.title}
              </button>
              <p className="text-sm opacity-80">{formatDue(task.dueAt)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
