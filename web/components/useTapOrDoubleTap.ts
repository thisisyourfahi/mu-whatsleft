import { useEffect, useRef } from "react";

/** How long to wait for a second tap before treating a tap as single. */
export const DOUBLE_TAP_MS = 250;

type TapHandlers = {
  onTap: () => void;
  onDoubleTap: () => void;
  delay?: number;
};

/**
 * Tells single taps from double taps (plain logic, no React, so it can be
 * tested with a fake clock).
 *
 * - One tap: waits `delay` ms; if no second tap comes, calls onTap.
 * - Two taps within `delay` ms: calls onDoubleTap right away, never onTap.
 * - A third quick tap starts a new single tap.
 */
export function createTapClassifier({ onTap, onDoubleTap, delay = DOUBLE_TAP_MS }: TapHandlers) {
  let pending: ReturnType<typeof setTimeout> | null = null;

  const cancel = () => {
    if (pending !== null) {
      clearTimeout(pending);
      pending = null;
    }
  };

  const tap = () => {
    if (pending !== null) {
      cancel();
      onDoubleTap();
      return;
    }
    pending = setTimeout(() => {
      pending = null;
      onTap();
    }, delay);
  };

  return { tap, cancel };
}

/**
 * React wrapper: returns a click handler that calls `onTap` for a single tap
 * and `onDoubleTap` for a double tap (or a mouse double-click).
 */
export function useTapOrDoubleTap(onTap: () => void, onDoubleTap: () => void) {
  // Always call the latest callbacks without rebuilding the classifier.
  const latest = useRef({ onTap, onDoubleTap });
  useEffect(() => {
    latest.current = { onTap, onDoubleTap };
  });

  // Built once the card is on screen; dropped (with any pending single tap)
  // when it goes away. Only read inside the click handler, never while rendering.
  const classifier = useRef<ReturnType<typeof createTapClassifier> | null>(null);
  useEffect(() => {
    const c = createTapClassifier({
      onTap: () => latest.current.onTap(),
      onDoubleTap: () => latest.current.onDoubleTap(),
    });
    classifier.current = c;
    return () => {
      c.cancel();
      classifier.current = null;
    };
  }, []);

  return () => classifier.current?.tap();
}
