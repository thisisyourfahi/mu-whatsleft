import { useEffect, useRef, useState, type RefObject } from "react";

/** The back flips to the front this long after the last tap or scroll. */
export const AUTO_FLIP_BACK_MS = 8000;

/**
 * Which side of a card is showing. The back flips to the front by itself,
 * unless the card `staysOpen`.
 *
 * - `restart`: someone is using the back, so count the 8 s from now.
 * - `hold`: don't flip back until `restart`.
 */
export function useFlip(backRef: RefObject<HTMLElement | null>, { staysOpen = false } = {}) {
  const [flipped, setFlipped] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hold = () => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };
  const restart = () => {
    hold();
    if (flipped && !staysOpen) timerRef.current = setTimeout(() => setFlipped(false), AUTO_FLIP_BACK_MS);
  };

  // Start the auto flip-back when flipped; on flipping back, reset the back's
  // scroll so it starts at the top next time.
  useEffect(() => {
    restart();
    if (!flipped && backRef.current) backRef.current.scrollTop = 0;
    return hold;
    // restart/hold only touch refs and the state setter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flipped]);

  // Next.js keeps a page that someone leaves, and shows it again when they go
  // back. By then the card should be on its front, like on a new page.
  useEffect(() => () => setFlipped(false), []);

  return { flipped, flip: () => setFlipped((f) => !f), restart, hold };
}
