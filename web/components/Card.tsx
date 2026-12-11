"use client";

import type { CSSProperties } from "react";
import { formatDue } from "@/lib/time";
import type { Task } from "@/lib/task";
import { Countdown } from "./Countdown";
import { useLineClamp } from "./useLineClamp";

type Props = {
  task: Pick<Task, "title" | "dueAt" | "type" | "look">;
};

/**
 * One task as a rectangular card in the grid (front side only; the flip and
 * back side come in T2.6). Its span, tilt and color come from the task.
 * Must be placed inside a `.card-grid` list.
 */
export function Card({ task }: Props) {
  const titleRef = useLineClamp<HTMLHeadingElement>();
  const { colSpan, rowSpan, tilt } = task.look;

  const style = {
    "--col-span": colSpan,
    "--row-span": rowSpan,
    "--tilt": `${tilt}deg`,
    "--card-bg": `var(--type-${task.type ?? "none"})`,
  } as CSSProperties;

  // "21 December · 10:00 AM" → break only before the "·" on narrow cards
  const [date, time] = formatDue(task.dueAt).split(" · ");

  return (
    <li className="card" style={style} data-type={task.type ?? "none"}>
      <div className="card-front">
        <h2 ref={titleRef} className="card-title">
          {task.title}
        </h2>
        <p className="card-due">
          <span className="whitespace-nowrap">{date}</span>{" "}
          <span className="whitespace-nowrap">· {time}</span>
        </p>
        <Countdown dueAt={task.dueAt} className="card-countdown block" />
      </div>
    </li>
  );
}
