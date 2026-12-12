"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { formatDue } from "@/lib/time";
import { TASK_TYPE_LABELS, type Task } from "@/lib/task";
import { Countdown } from "./Countdown";
import { useLineClamp } from "./useLineClamp";
import { useTapOrDoubleTap } from "./useTapOrDoubleTap";

/** The back flips to the front this long after the last tap or scroll. */
export const AUTO_FLIP_BACK_MS = 8000;

type Props = {
  task: Pick<Task, "title" | "dueAt" | "type" | "look" | "course" | "description">;
  /** Whether this visitor has ticked the task (the board owns this state). */
  ticked: boolean;
  /** Called on double-tap / Space: the board flips `ticked`. */
  onToggleTick: () => void;
  /** Deadline reached: the card turns grey (the board has the clock). */
  pastDue: boolean;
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
 * - Keyboard: Enter flips, Space ticks.
 * - Past its deadline: plain grey on both sides, with a "Time's up" stamp
 *   where the countdown was.
 * - With `onEdit`: tap, Enter or Space open the form instead, and a pencil
 *   shows it. Ticks are hidden meanwhile, so every card is easy to read.
 *
 * Must be placed inside a `.card-grid` list.
 */
export function TaskCard({ task, ticked, onToggleTick, pastDue, onEdit }: Props) {
  const titleRef = useLineClamp<HTMLHeadingElement>();
  const backRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [flipped, setFlipped] = useState(false);

  const stopTimer = () => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };
  const startTimer = () => {
    stopTimer();
    timerRef.current = setTimeout(() => setFlipped(false), AUTO_FLIP_BACK_MS);
  };

  // Start the auto flip-back when flipped; on flipping back, reset the back's
  // scroll so it starts at the top next time.
  useEffect(() => {
    if (flipped) {
      startTimer();
    } else {
      stopTimer();
      if (backRef.current) backRef.current.scrollTop = 0;
    }
    return stopTimer;
    // startTimer/stopTimer only touch refs and the state setter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flipped]);

  const flip = () => setFlipped((f) => !f);
  const tick = () => {
    onToggleTick();
    if (flipped) startTimer(); // ticking the back counts as using it
  };
  const onTap = useTapOrDoubleTap(flip, tick);

  const onKeyDown = (e: KeyboardEvent) => {
    if (onEdit && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      onEdit();
    } else if (e.key === "Enter") {
      e.preventDefault();
      flip();
    } else if (e.key === " ") {
      e.preventDefault(); // don't scroll the page
      tick();
    }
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
      className="card"
      style={style}
      data-type={task.type ?? "none"}
      data-flipped={isFlipped}
      data-ticked={isTicked}
      data-editing={onEdit !== undefined}
      data-past-due={pastDue}
    >
      <div
        className="card-inner"
        role="button"
        tabIndex={0}
        // A toggle button: "pressed" = ticked as done. (The full spoken
        // label comes in T7.3.)
        aria-pressed={onEdit ? undefined : ticked}
        aria-label={onEdit && `Edit ${task.title}`}
        onClick={onEdit ?? onTap}
        onKeyDown={onKeyDown}
      >
        <div className="card-face card-front" aria-hidden={isFlipped}>
          {onEdit && <Pencil />}
          <h2 ref={titleRef} className="card-title">
            {task.title}
          </h2>
          {due}
          <Countdown dueAt={task.dueAt} className="card-countdown block" />
        </div>

        <div
          ref={backRef}
          className="card-face card-back"
          aria-hidden={!isFlipped}
          onScroll={() => {
            if (flipped) startTimer();
          }}
        >
          {meta && <p className="card-back-meta">{meta}</p>}
          <p className="card-back-title">{task.title}</p>
          {task.description && <p className="card-back-desc">{task.description}</p>}
          {due}
        </div>
      </div>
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
