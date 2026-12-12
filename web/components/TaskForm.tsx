import { useEffect, useId, useRef, useState } from "react";
import {
  addTaskAction,
  changeTaskAction,
  deleteTaskAction,
  shuffleLookAction,
} from "@/app/[slug]/actions";
import { TASK_TYPE_LABELS, TASK_TYPES, type Task } from "@/lib/task";
import {
  changedFields,
  checkNewTask,
  checkTaskChanges,
  EMPTY,
  fieldsOf,
  MAX_COURSE_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_NAME_LENGTH,
  type TaskErrors,
  type TaskFields,
} from "@/lib/task-fields";
import { formatDue, isPastDue } from "@/lib/time";
import { BUTTON, Field, FIELD } from "./BatchFields";
import { LINK, NoteLine, Question, SECOND_BUTTON, Sheet, useEdit } from "./Sheet";

const TIME_SHORTCUTS = [
  { label: "10:00 AM", time: "10:00" },
  { label: "11:59 PM", time: "23:59" },
];

type Props = {
  threadKey: string;
  /** The task to change, as it was when the form opened; null to add one. */
  task: Task | null;
  /** Course codes already used on this board. */
  courses: readonly string[];
  onClose: () => void;
};

type Asking = { kind: "past"; addAnother: boolean } | { kind: "delete" };

/**
 * Add or change a task, in a panel over the board.
 *
 * Only changed fields are sent, so another editor's change to a different
 * field stays. Questions ("Delete it?") appear in place of the buttons.
 */
export function TaskForm({ threadKey, task, courses, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const ids = useId();

  const [before, setBefore] = useState(() => (task ? fieldsOf(task) : EMPTY));
  const [fields, setFields] = useState(before);
  const [errors, setErrors] = useState<TaskErrors>({});
  const [question, setQuestion] = useState<Asking | null>(null);
  const { busy, note, setNote, run } = useEdit();

  const changed = changedFields(before, fields);
  const isChanged = Object.keys(changed).length > 0;

  useEffect(() => {
    // Only when there's something to type first: this opens a phone's keyboard.
    if (!task) nameRef.current?.focus();
  }, [task]);

  useEffect(() => {
    dialogRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  const change = (name: keyof TaskFields, value: string) => {
    setFields((f) => ({ ...f, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
    setNote(null);
    setQuestion(null);
  };

  /** Closing the dialog itself puts the focus back on the card it came from. */
  const close = () => dialogRef.current?.close();

  const save = (addAnother: boolean, pastIsFine = false) => {
    if (task && !isChanged) return close();
    const checked = task ? checkTaskChanges(changed) : checkNewTask(fields);
    setNote(null);
    setErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    const { dueAt } = checked.values;
    if (dueAt && isPastDue(dueAt, new Date()) && !pastIsFine) {
      return setQuestion({ kind: "past", addAnother });
    }
    setQuestion(null);
    run(
      () => (task ? changeTaskAction(threadKey, task.id, changed) : addTaskAction(threadKey, fields)),
      () => {
        if (!addAnother) return close();
        const next = { ...EMPTY, course: fields.course };
        setBefore(next);
        setFields(next);
        setNote({ text: `Added "${fields.title.trim()}".`, bad: false });
        nameRef.current?.focus();
      },
      (refused) => setErrors(refused.errors ?? {}),
    );
  };

  const input = (name: keyof TaskFields) => ({
    name,
    value: fields[name],
    autoComplete: "off",
    className: `${FIELD} min-h-11 min-w-0`,
    onChange: (e: { target: { value: string } }) => change(name, e.target.value),
  });

  const due = checkTaskChanges({ date: fields.date, time: fields.time });

  return (
    <Sheet
      dialogRef={dialogRef}
      title={task ? "Edit task" : "Add a task"}
      canTapAway={!isChanged}
      onClose={onClose}
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && !question) save(false);
        }}
      >
        <Field label="Name" error={errors.title}>
          {(aria) => <input {...input("title")} {...aria} ref={nameRef} maxLength={MAX_NAME_LENGTH} />}
        </Field>

        <div>
          <div className="grid grid-cols-2 gap-x-4">
            <Field label="Date" error={errors.date}>
              {(aria) => <input {...input("date")} {...aria} type="date" />}
            </Field>
            <Field label="Time" error={errors.time}>
              {(aria) => <input {...input("time")} {...aria} type="time" />}
            </Field>
          </div>
          <p className="mt-2 flex justify-end gap-x-4 text-sm">
            {TIME_SHORTCUTS.map(({ label, time }) => (
              <button key={time} type="button" className={`${LINK} py-1`} onClick={() => change("time", time)}>
                {label}
              </button>
            ))}
          </p>
          {/* The boxes above follow the device's own date style; this doesn't. */}
          {due.ok && due.values.dueAt && (
            <p className="mt-1 text-right text-sm">Due {formatDue(due.values.dueAt)}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-x-4">
          <Field label="Course (optional)" error={errors.course}>
            {(aria) => (
              <input {...input("course")} {...aria} list={`${ids}-courses`} maxLength={MAX_COURSE_LENGTH} />
            )}
          </Field>
          <datalist id={`${ids}-courses`}>
            {courses.map((course) => (
              <option key={course} value={course} />
            ))}
          </datalist>
          <Field label="Type (optional)" error={errors.type}>
            {(aria) => (
              <select {...input("type")} {...aria}>
                <option value="">None</option>
                {TASK_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {TASK_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>

        <Field label="Description (optional)" error={errors.description}>
          {(aria) => (
            <textarea {...input("description")} {...aria} rows={3} maxLength={MAX_DESCRIPTION_LENGTH} />
          )}
        </Field>

        <NoteLine note={note} />

        {question ? (
          <Question
            text={
              question.kind === "delete"
                ? `Delete "${before.title}"? It will be gone for everyone, for good.`
                : "This has already passed. Save anyway?"
            }
            no={question.kind === "delete" ? "Keep it" : "Go back"}
            yes={question.kind === "delete" ? "Delete" : "Save anyway"}
            onNo={() => setQuestion(null)}
            onYes={() => {
              if (question.kind === "past") return save(question.addAnother, true);
              setQuestion(null);
              if (task) run(() => deleteTaskAction(threadKey, task.id), close);
            }}
          />
        ) : (
          <div className="flex flex-col gap-3">
            <button type="submit" className={BUTTON} disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </button>
            {task ? (
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-2 text-sm">
                <button
                  type="button"
                  className={`${LINK} py-1`}
                  disabled={busy}
                  onClick={() =>
                    run(
                      () => shuffleLookAction(threadKey, task.id),
                      () => setNote({ text: "The card has a new size.", bad: false }),
                    )
                  }
                >
                  Shuffle the card&rsquo;s size
                </button>
                <button
                  type="button"
                  className={`${LINK} py-1 text-danger`}
                  disabled={busy}
                  onClick={() => setQuestion({ kind: "delete" })}
                >
                  Delete this task
                </button>
              </div>
            ) : (
              <button type="button" className={SECOND_BUTTON} disabled={busy} onClick={() => save(true)}>
                Save and add another
              </button>
            )}
          </div>
        )}
      </form>
    </Sheet>
  );
}
