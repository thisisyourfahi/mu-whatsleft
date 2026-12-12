import { useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { focusSide, useFlip, useFocusFollows } from "./useFlip";
import { useTapOrDoubleTap } from "./useTapOrDoubleTap";

/**
 * How a card that flips and ticks is used, on boards and on the homepage.
 *
 * - Tap or click: flips. Twice: ticks.
 * - Keyboard, on either side: Enter flips, Space ticks.
 * - Screen reader: pressing it flips. Its double-tap is a press, so ticking
 *   needs a button of its own.
 * - Links and buttons on the card do only what they're for.
 *
 * Each side must be separate for a screen reader: whatever is inside a button
 * is only its name, so a link in there couldn't be reached.
 */
export function useTickableCard(onTick: () => void) {
  const cardRef = useRef<HTMLLIElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const { flipped, flip, flipAndStay, restart, focusProps } = useFlip(backRef);
  useFocusFollows(flipped, cardRef, frontRef, backRef);

  const tick = () => {
    onTick();
    restart(); // ticking the back counts as using it
  };
  const onTap = useTapOrDoubleTap(flip, tick);

  /** VoiceOver on iPhones sends a touch without a size. */
  const sizeless = useRef(false);

  return {
    flipped,
    cardRef,
    frontRef,
    backRef,
    tick,
    /** For the whole card. */
    focusProps,
    /** For what turns: both sides together. */
    tapProps: {
      onPointerDown: (e: PointerEvent) => {
        sizeless.current = e.width === 0 && e.height === 0;
      },
      onClick: (e: MouseEvent) => {
        if ((e.target as Element).closest("a, button")) return;
        // A press by a screen reader: no finger or mouse was counted.
        if (e.detail === 0 || sizeless.current) {
          focusSide(flipped ? backRef.current : frontRef.current);
          flipAndStay();
        } else {
          onTap();
        }
      },
    },
    /** For whatever has the focus on each side. */
    onKeyDown: (e: KeyboardEvent) => {
      if (e.target !== e.currentTarget) return; // on a link
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault(); // Space would scroll the page
      if (e.key === "Enter") flipAndStay();
      else tick();
    },
    /** For the back, so reading it keeps it open. */
    onScroll: restart,
  };
}
