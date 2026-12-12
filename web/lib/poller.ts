/**
 * Decides when an open board asks "has anything changed?". Plain timing logic,
 * no React or network, so tests can run it on a fake clock.
 *
 * - Every 5 s while someone is using the page.
 * - Once a minute after 5 minutes without a tap, scroll or key press; back to
 *   5 s (with an immediate check) at the next one. A page left open all night
 *   would otherwise send about 700 requests an hour.
 * - Not at all while the tab is hidden; an immediate check when it's shown.
 * - One check at a time: the wait starts when the previous check has finished.
 * - A failed check (no connection) is ignored; the next one tries again.
 */

export const ACTIVE_MS = 5_000;
export const IDLE_MS = 60_000;
export const IDLE_AFTER_MS = 5 * 60_000;

export type Poller = {
  /** The tab was shown or hidden. Nothing happens until the first `true`. */
  setVisible(visible: boolean): void;
  /** Someone tapped, scrolled or pressed a key. */
  activity(): void;
  stop(): void;
};

export function createPoller(check: () => Promise<void>): Poller {
  let visible = false;
  let stopped = false;
  let checking = false;
  let lastActivity = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const isIdle = () => Date.now() - lastActivity >= IDLE_AFTER_MS;

  const schedule = () => {
    clearTimeout(timer);
    if (!visible || stopped) return;
    timer = setTimeout(run, isIdle() ? IDLE_MS : ACTIVE_MS);
  };

  const run = async () => {
    clearTimeout(timer);
    if (checking || !visible || stopped) return;
    checking = true;
    try {
      await check();
    } catch {
      // Offline or the server didn't answer: keep the board, try again later.
    } finally {
      checking = false;
      schedule();
    }
  };

  return {
    setVisible(next) {
      if (next === visible) return;
      visible = next;
      if (visible) {
        lastActivity = Date.now();
        void run();
      } else {
        clearTimeout(timer);
      }
    },
    activity() {
      const wasIdle = isIdle();
      lastActivity = Date.now();
      if (wasIdle) void run();
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
