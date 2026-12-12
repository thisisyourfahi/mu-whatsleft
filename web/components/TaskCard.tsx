"use client";

import { useId, type CSSProperties, type KeyboardEvent } from "react";
import { splitLinks } from "@/lib/links";
import { formatDue } from "@/lib/time";
import { TASK_TYPE_LABELS, type Task } from "@/lib/task";
import { taskLabel } from "@/lib/task-label";
import { Countdown } from "./Countdown";
import { useLineClamp } from "./useLineClamp";
import { useTickableCard } from "./useTickableCard";

type Props = {
  task: Pick<Task, "title" | "dueAt" | "type" | "look" | "course" | "description">;
  /** Whether this visitor has ticked the task (the board owns this state). */
  ticked: boolean;
  /** Called on double-tap / Space: the board flips `ticked`. */
  onToggleTick: () => void;
  /** Deadline reached: the card turns grey (the board has the clock). */
  pastDue: boolean;
  /** "3 days left", for screen readers; null before the board has a clock. */
  left: string | null;
  /** While editing: a tap opens the form, and the card doesn't flip or tick. */
  onEdit?: () => void;
};

/**
 * One task as a rectangular card in the grid.
 *
 * - Tap: flip over to the back (full title, course · type, description, due
 *   date). It flips back on another tap or 8 s after the last tap or scroll.
 *   The back scrolls when its text doesn't fit.
 * - Double-tap (or mouse double-click): tick / untick, on either side.
 * - Keyboard: Enter flips, Space ticks. Turned that way, the card stays open
 *   until they turn it back or leave it.
 * - Screen readers hear it all in one sentence (lib/task-label.ts), and get a
 *   button to tick it, which also shows when reached with the keyboard.
 * - A link in the description opens in a new tab and does nothing to the card.
 * - Past its deadline: plain grey on both sides, with a "Time's up" stamp
 *   where the countdown was.
 * - With `onEdit`: tap, Enter or Space open the form instead, and a pencil
 *   shows it. Ticks are hidden meanwhile, so every card is easy to read.
 *
 * Must be placed inside a `.card-grid` list.
 */
export function TaskCard({ task, ticked, onToggleTick, pastDue, left, onEdit }: Props) {
  const titleRef = useLineClamp<HTMLHeadingElement>();
  const id = useId();
  const { flipped, cardRef, frontRef, backRef, tick, focusProps, tapProps, onKeyDown, onScroll } =
    useTickableCard(onToggleTick);

  const onEditKey = (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    onEdit?.();
  };

  const isFlipped = flipped && !onEdit;
  const isTicked = ticked && !onEdit;

  const { colSpan, rowSpan, tilt } = task.look;
  const style = {
    "--col-span": colSpan,
    "--row-span": rowSpan,
    "--tilt": `${tilt}deg`,
    "--card-bg": `var(--type-${task.type ?? "none"})`,
  } as CSSProperties;

  // "21 December · 10:00 AM" → break only before the "·" on narrow cards
  const [date, time] = formatDue(task.dueAt).split(" · ");
  const due = (
    <p className="card-due">
      <span className="whitespace-nowrap">{date}</span>{" "}
      <span className="whitespace-nowrap">· {time}</span>
    </p>
  );
  const meta = [task.course, task.type && TASK_TYPE_LABELS[task.type]].filter(Boolean).join(" · ");

  return (
    <li
      ref={cardRef}
      className="card"
      style={style}
      data-type={task.type ?? "none"}
      data-flipped={isFlipped}
      data-ticked={isTicked}
      data-editing={onEdit !== undefined}
      data-past-due={pastDue}
      {...focusProps}
    >
      <div className="card-inner" {...(onEdit ? { onClick: onEdit } : tapProps)}>
        <div
          ref={frontRef}
          className="card-face card-front"
          role="button"
          tabIndex={0}
          aria-label={onEdit ? `Edit ${task.title}` : taskLabel(task, left, ticked)}
          inert={isFlipped}
          onKeyDown={onEdit ? onEditKey : onKeyDown}
        >
          {onEdit && <Pencil />}
          <h2 ref={titleRef} className="card-title">
            {task.title}
          </h2>
          {due}
          <Countdown dueAt={task.dueAt} className="card-countdown block" />
        </div>

        {/* Reads itself out when a screen reader gets here by turning the card. */}
        <div
          ref={backRef}
          className="card-face card-back"
          role="group"
          tabIndex={0}
          aria-label={`${task.title}, details`}
          aria-describedby={`${id}-meta ${id}-desc ${id}-due`}
          inert={!isFlipped}
          onKeyDown={onKeyDown}
          onScroll={onScroll}
        >
          {meta && (
            <p id={`${id}-meta`} className="card-back-meta">
              {meta}
            </p>
          )}
          <p className="card-back-title">{task.title}</p>
          {task.description && (
            <p id={`${id}-desc`} className="card-back-desc">
              {splitLinks(task.description).map((part, i) =>
                typeof part === "string" ? (
                  part
                ) : (
                  <a
                    key={i}
                    href={part.href}
                    title={part.href}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="underline underline-offset-2"
                  >
                    {part.label}
                  </a>
                ),
              )}
            </p>
          )}
          <div id={`${id}-due`} className="mt-auto">
            {due}
          </div>
        </div>
      </div>

      {!onEdit && (
        <button type="button" className="done-button not-focus-visible:sr-only" onClick={tick}>
          {ticked ? "Mark as not done" : "Mark as done"}
          <span className="sr-only">: {task.title}</span>
        </button>
      )}
    </li>
  );
}

function Pencil() {
  return (
    <svg className="card-pencil" viewBox="0 0 24 24" aria-hidden>
      <path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19z M14 6.5 17.5 10" />
    </svg>
  );
}
