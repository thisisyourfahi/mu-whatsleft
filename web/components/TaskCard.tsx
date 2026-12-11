"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { formatDue } from "@/lib/time";
import { TASK_TYPE_LABELS, type Task } from "@/lib/task";
import { Countdown } from "./Countdown";
import { useLineClamp } from "./useLineClamp";

/** The back flips to the front this long after the last tap or scroll. */
export const AUTO_FLIP_BACK_MS = 8000;

type Props = {
  task: Pick<Task, "title" | "dueAt" | "type" | "look" | "course" | "description">;
};

/**
 * One task as a rectangular card in the grid. Tap to flip it over and read
 * the back (full title, course · type, description, due date); it flips back
 * on another tap or 8 s after the last scroll. The back scrolls when its text
 * doesn't fit. Must be placed inside a `.card-grid` list.
 *
 * For now a single tap flips. T2.7 adds tap vs double-tap (double-tap ticks).
 */
export function TaskCard({ task }: Props) {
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

  const toggle = () => setFlipped((f) => !f);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      toggle();
    }
  };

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
    <li className="card" style={style} data-type={task.type ?? "none"} data-flipped={flipped}>
      <div
        className="card-inner"
        role="button"
        tabIndex={0}
        aria-pressed={flipped}
        onClick={toggle}
        onKeyDown={onKeyDown}
      >
        <div className="card-face card-front" aria-hidden={flipped}>
          <h2 ref={titleRef} className="card-title">
            {task.title}
          </h2>
          {due}
          <Countdown dueAt={task.dueAt} className="card-countdown block" />
        </div>

        <div
          ref={backRef}
          className="card-face card-back"
          aria-hidden={!flipped}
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
