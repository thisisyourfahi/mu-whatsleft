import { useCallback, useSyncExternalStore } from "react";
import { createTickStore, type TickStore } from "@/lib/ticks";

/**
 * This visitor's ticks for one thread, saved in their browser.
 *
 * - Survive reloads and closing the browser (localStorage).
 * - Stay in sync across tabs showing the same thread.
 * - On the server and during hydration there are no ticks yet (the server
 *   can't see the browser's storage), so saved ticks appear right after load.
 *
 * Sign-in sync (T4.5) will build on this.
 */

let store: TickStore | null = null;

/** One store per page, created in the browser on first use. */
function getStore(): TickStore {
  if (!store) {
    const s = createTickStore(() => window.localStorage);
    // Another tab changed storage: pick it up here.
    window.addEventListener("storage", (e) => s.refreshFromStorage(e.key));
    store = s;
  }
  return store;
}

const NO_TICKS: ReadonlySet<string> = new Set();

/**
 * @param threadKey which thread's ticks (stable per thread)
 * @param liveIds   IDs of the tasks currently on the board; when given, ticks
 *                  for tasks that are gone are tidied away on the next toggle
 */
export function useTicks(threadKey: string, liveIds?: readonly string[]) {
  const subscribe = useCallback(
    (listener: () => void) => getStore().subscribe(threadKey, listener),
    [threadKey],
  );
  const ticked = useSyncExternalStore(
    subscribe,
    () => getStore().getSnapshot(threadKey),
    () => NO_TICKS,
  );

  const toggle = useCallback(
    (taskId: string) => getStore().toggle(threadKey, taskId, liveIds),
    [threadKey, liveIds],
  );

  return { ticked, toggle };
}
