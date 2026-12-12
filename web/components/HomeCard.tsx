"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import type { TaskType } from "@/lib/task";
import { useTickableCard } from "./useTickableCard";

type Props = {
  /** Its place in the homepage's grid: "slogan" → .home-slogan in globals.css. */
  place: string;
  /** Colored like this type of task; plain paper without one. */
  color?: TaskType;
  /** Degrees. */
  tilt: number;
  front: ReactNode;
  back: ReactNode;
  /** A link or button at the bottom of the back. */
  action?: ReactNode;
};

/**
 * A card that explains the site, on the homepage. It works like a task's card
 * on a board, so people learn by trying: tap flips (Enter), double-tap ticks
 * (Space). These ticks aren't saved.
 */
export function HomeCard({ place, color, tilt, front, back, action }: Props) {
  const [ticked, setTicked] = useState(false);
  const { flipped, cardRef, frontRef, backRef, focusProps, tapProps, onKeyDown, onScroll } = useTickableCard(() =>
    setTicked((t) => !t),
  );

  return (
    <li
      ref={cardRef}
      className={`card home-${place}`}
      style={{ "--tilt": `${tilt}deg`, "--card-bg": `var(--type-${color ?? "none"})` } as CSSProperties}
      data-flipped={flipped}
      data-ticked={ticked}
      {...focusProps}
    >
      <div className="card-inner" {...tapProps}>
        <div
          ref={frontRef}
          className="card-face card-front"
          role="button"
          tabIndex={0}
          aria-pressed={ticked}
          inert={flipped}
          onKeyDown={onKeyDown}
        >
          {front}
        </div>
        <div ref={backRef} className="card-face card-back home-back" inert={!flipped} onScroll={onScroll}>
          <div
            className="home-back-text"
            role="button"
            tabIndex={0}
            aria-pressed={ticked}
            onKeyDown={onKeyDown}
          >
            {back}
          </div>
          {action && <div className="mt-auto">{action}</div>}
        </div>
      </div>
    </li>
  );
}
