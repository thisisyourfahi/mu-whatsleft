import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type RefObject } from "react";

/** The back flips to the front this long after the last tap or scroll. */
export const AUTO_FLIP_BACK_MS = 8000;

/**
 * Which side of a card is showing. The back flips to the front by itself,
 * unless the card `staysOpen`, or someone is on it with a keyboard or a screen
 * reader: 8 s can be too short for them. Then it flips back when they leave.
 *
 * - `restart`: someone is using the back, so count the 8 s from now.
 * - `flipAndStay`: for a flip by keyboard or screen reader.
 * - `focusProps`: for the whole card.
 */
export function useFlip(backRef: RefObject<HTMLElement | null>, { staysOpen = false } = {}) {
  const [flipped, setFlipped] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Open until they leave it, instead of for 8 s. */
  const heldRef = useRef(false);

  const stop = () => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };
  const restart = () => {
    stop();
    if (flipped && !staysOpen && !heldRef.current) {
      timerRef.current = setTimeout(() => setFlipped(false), AUTO_FLIP_BACK_MS);
    }
  };

  const turn = (held: boolean) => {
    heldRef.current = held;
    setFlipped((f) => !f);
  };

  const focusProps = {
    onFocus: (e: FocusEvent) => {
      // Not after a tap or mouse click: browsers draw no outline then.
      if (!e.target.matches(":focus-visible")) return;
      heldRef.current = true;
      stop();
    },
    onBlur: (e: FocusEvent) => {
      if (!heldRef.current || staysOpen) return;
      const card = e.currentTarget;
      // Still on the card, or only away in another tab or window.
      if (card.contains(e.relatedTarget) || card.contains(document.activeElement)) return;
      heldRef.current = false;
      setFlipped(false);
    },
  };

  // Start the auto flip-back when flipped; on flipping back, reset the back's
  // scroll so it starts at the top next time.
  useEffect(() => {
    restart();
    if (!flipped && backRef.current) backRef.current.scrollTop = 0;
    return stop;
    // restart/stop only touch refs and the state setter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flipped]);

  // Next.js keeps a page that someone leaves, and shows it again when they go
  // back. By then the card should be on its front, like on a new page.
  useEffect(() => () => setFlipped(false), []);

  return { flipped, flip: () => turn(false), flipAndStay: () => turn(true), restart, focusProps };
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
    focusSide(flipped ? backRef.current : frontRef.current);
  }, [flipped, cardRef, frontRef, backRef]);
}

/** Focus a side of a card, or the first thing on it that can have the focus. */
export function focusSide(side: HTMLElement | null) {
  const target = side?.matches("[tabindex]") ? side : side?.querySelector<HTMLElement>("[tabindex], a, button");
  target?.focus({ preventScroll: true });
}
