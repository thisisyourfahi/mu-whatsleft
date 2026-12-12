"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import type { TaskType } from "@/lib/task";
import { useFlip } from "./useFlip";
import { useTapOrDoubleTap } from "./useTapOrDoubleTap";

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
 *
 * Unlike a task's card, each side is its own button, because the back can hold
 * a link, which can't be inside a button.
 */
export function HomeCard({ place, color, tilt, front, back, action }: Props) {
  const cardRef = useRef<HTMLLIElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const { flipped, flip, restart, hold } = useFlip(backRef);
  useFocusFollows(flipped, cardRef, frontRef, backRef);
  const [ticked, setTicked] = useState(false);

  const tick = () => {
    setTicked((t) => !t);
    restart();
  };
  const onTap = useTapOrDoubleTap(flip, tick);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget) return; // on the link
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    if (e.key === "Enter") flip();
    else tick();
  };

  return (
    <li
      ref={cardRef}
      className={`card home-${place}`}
      style={{ "--tilt": `${tilt}deg`, "--card-bg": `var(--type-${color ?? "none"})` } as CSSProperties}
      data-flipped={flipped}
      data-ticked={ticked}
    >
      <div
        className="card-inner"
        onClick={(e) => {
          if (!(e.target as Element).closest("a, button")) onTap();
        }}
      >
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
        <div ref={backRef} className="card-face card-back home-back" inert={!flipped} onScroll={restart}>
          <div
            className="home-back-text"
            role="button"
            tabIndex={0}
            aria-pressed={ticked}
            onKeyDown={onKeyDown}
          >
            {back}
          </div>
          {action && (
            // Someone on the link with a keyboard shouldn't have it turned away.
            <div className="mt-auto" onFocus={hold} onBlur={restart}>
              {action}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * When a card turns, the side that had the keyboard focus can't be used any
 * more, so the focus moves to the other side. It stays where it is when it's
 * somewhere else on the page.
 */
export function useFocusFollows(
  flipped: boolean,
  cardRef: RefObject<HTMLElement | null>,
  frontRef: RefObject<HTMLElement | null>,
  backRef: RefObject<HTMLElement | null>,
) {
  useLayoutEffect(() => {
    if (!cardRef.current?.contains(document.activeElement)) return;
    const side = flipped ? backRef.current : frontRef.current;
    const target = side?.matches("[tabindex]") ? side : side?.querySelector<HTMLElement>("[tabindex], a, button");
    target?.focus({ preventScroll: true });
  }, [flipped, cardRef, frontRef, backRef]);
}
