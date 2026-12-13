import { useEffect, useRef } from "react";

/**
 * How long a second tap may take to start before the first counts as single.
 * The same as Android's own double-tap.
 */
export const DOUBLE_TAP_MS = 300;

/** A second tap that started in time may take this long to lift. */
export const SECOND_TAP_MS = 500;

type TapHandlers = {
  onTap: () => void;
  onDoubleTap: () => void;
  delay?: number;
};

/**
 * Tells single taps from double taps (plain logic, no React, so it can be
 * tested with a fake clock).
 *
 * `press` is a finger (or mouse button) going down, `tap` a finished tap.
 *
 * - One tap: waits `delay` ms; if no second one starts, calls onTap.
 * - A second one that starts within `delay` ms: calls onDoubleTap as soon as
 *   it's finished, never onTap. Counting until it *finished* would be too
 *   strict: fingers are slower than a mouse.
 * - A second one that never becomes a tap (e.g. a swipe): the first was single.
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

  const singleAfter = (ms: number) => {
    cancel();
    pending = setTimeout(() => {
      pending = null;
      onTap();
    }, ms);
  };

  const press = () => {
    if (pending !== null) singleAfter(SECOND_TAP_MS);
  };

  const tap = () => {
    if (pending === null) return singleAfter(delay);
    cancel();
    onDoubleTap();
  };

  return { press, tap, cancel };
}

/**
 * React wrapper: call `press` on pointerdown and `tap` on click. Then `onTap`
 * is called for a single tap and `onDoubleTap` for a double tap (or a mouse
 * double-click).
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

  return {
    press: () => classifier.current?.press(),
    tap: () => classifier.current?.tap(),
  };
}
