import { useRouter } from "next/navigation";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { signOut } from "@/lib/auth-client";
import { createTickSync, type SendTicks, type TickSync } from "@/lib/tick-sync";
import { createTickStore, type TickStore } from "@/lib/ticks";

/**
 * This visitor's ticks for one thread, saved in their browser.
 *
 * - Survive reloads and closing the browser (localStorage).
 * - Stay in sync across tabs showing the same thread.
 * - On the server and during hydration there are no ticks yet (the server
 *   can't see the browser's storage), so saved ticks appear right after load.
 * - When signed in, useTickSync keeps them in step with the account.
 */

let ticks: { store: TickStore; sync: TickSync } | null = null;

/** One store per page, created in the browser on first use. */
function getTicks() {
  if (!ticks) {
    const store = createTickStore(() => window.localStorage);
    // Another tab changed storage: pick it up here.
    window.addEventListener("storage", (e) => store.refreshFromStorage(e.key));
    ticks = { store, sync: createTickSync(store, sendTicks) };
  }
  return ticks;
}

const sendTicks: SendTicks = async (threadKey, request) => {
  const response = await fetch(`/api/ticks/${threadKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    keepalive: true, // a tick made just before closing the page still arrives
    signal: AbortSignal.timeout(10_000),
  });
  if (response.ok) return ((await response.json()) as { taskIds: string[] }).taskIds;
  if (response.status === 401) return "signed out";
  if (response.status < 500) return "refused";
  throw new Error("Ticks couldn't be saved");
};

const NO_TICKS: ReadonlySet<string> = new Set();

/**
 * @param threadKey which thread's ticks (stable per thread)
 * @param liveIds   IDs of the tasks currently on the board; when given, ticks
 *                  for tasks that are gone are tidied away on the next toggle
 */
export function useTicks(threadKey: string, liveIds?: readonly string[]) {
  const subscribe = useCallback(
    (listener: () => void) => getTicks().store.subscribe(threadKey, listener),
    [threadKey],
  );
  const ticked = useSyncExternalStore(
    subscribe,
    () => getTicks().store.getSnapshot(threadKey),
    () => NO_TICKS,
  );

  const toggle = useCallback(
    (taskId: string) => {
      const { store, sync } = getTicks();
      store.toggle(threadKey, taskId, liveIds);
      void sync.sync(threadKey); // does nothing when signed out
    },
    [threadKey, liveIds],
  );

  return { ticked, toggle };
}

/**
 * Keeps this browser's ticks in step with the account of whoever is signed in
 * (`userId`, null when nobody is). With a `threadKey`, that board's ticks are
 * fetched now, when someone comes back to the tab, and when the connection
 * returns. Ticking sends them too, through useTicks.
 */
export function useTickSync(userId: string | null, threadKey?: string) {
  const router = useRouter();
  useEffect(() => {
    if (!userId) return;
    const { sync } = getTicks();
    // Signed out, or in as someone else, in another tab: show that here too.
    sync.setPerson({ id: userId, onSignedOut: () => router.refresh() });

    const catchUp = () => {
      if (threadKey && document.visibilityState === "visible") void sync.sync(threadKey);
    };
    catchUp();
    document.addEventListener("visibilitychange", catchUp);
    window.addEventListener("online", catchUp);
    return () => {
      sync.setPerson(null);
      document.removeEventListener("visibilitychange", catchUp);
      window.removeEventListener("online", catchUp);
    };
  }, [userId, threadKey, router]);
}

/**
 * Sign out, and take the account's ticks out of this browser. Anything not
 * saved yet is sent first, but a bad connection can't hold up signing out.
 */
export async function signOutWithTicks(): Promise<void> {
  const { store, sync } = getTicks();
  await Promise.race([sync.sendAll(), new Promise((resolve) => setTimeout(resolve, 3000))]);
  await signOut();
  sync.setPerson(null);
  store.forgetAccount();
}
