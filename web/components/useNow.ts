import { useSyncExternalStore } from "react";

/**
 * One shared clock for the whole page.
 *
 * Every countdown reads the time from here, so a board with 15 tasks runs one
 * timer, not 15, and all countdowns change on the same exact second.
 *
 * - Ticks on whole-second boundaries (12:00:01.000, 12:00:02.000, ...).
 * - Starts when the first countdown appears; stops when the last one goes.
 * - On the server (and during hydration) the time is `null`, so a countdown
 *   renders only in the browser and server/browser HTML always match.
 */

type Listener = () => void;

const listeners = new Set<Listener>();
let now: Date | null = null; // the current snapshot; same object until the next tick
let timer: ReturnType<typeof setTimeout> | null = null;

let nextAt = 0; // the whole second the pending tick is meant for (ms)

const floorToSecond = (ms: number) => Math.floor(ms / 1000) * 1000;

function scheduleTickAt(target: number) {
  nextAt = target;
  timer = setTimeout(tick, Math.max(0, target - Date.now()));
}

function tick() {
  // Timers can fire a millisecond or two early or late. Report the whole
  // second this tick was scheduled for, so a countdown never repeats or skips
  // a second. If the tick is very late (e.g. a background tab, where browsers
  // slow timers down), use the real current second instead.
  now = new Date(Math.max(nextAt, floorToSecond(Date.now())));
  for (const listener of listeners) listener();
  if (listeners.size > 0) scheduleTickAt(now.getTime() + 1000);
  else timer = null;
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  if (timer === null) {
    now = new Date();
    scheduleTickAt(floorToSecond(Date.now()) + 1000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };
}

function getSnapshot(): Date {
  // While nothing is subscribed the clock isn't ticking, so refresh a stale
  // snapshot here. Within the same second it returns the same object, which
  // React requires (a new object on every call would loop forever).
  if (now === null || (timer === null && Date.now() - now.getTime() >= 1000)) {
    now = new Date();
  }
  return now;
}

function getServerSnapshot(): null {
  return null;
}

/** Exposed for tests only. */
export const nowStore = { subscribe, getSnapshot, getServerSnapshot };

/** The current time, updated every second. `null` on the server and during hydration. */
export function useNow(): Date | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
