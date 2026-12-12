import { applyChanges, changesBetween, type TickChanges, type TickStore } from "./ticks";

/**
 * Keeps the ticks in this browser and the ones in someone's account the same.
 * Plain logic, no React or network, so tests can play several devices at once.
 *
 * The browser's copy is what the board shows, so ticking is instant. A sync
 * sends what changed here since the account was last heard from, and takes over
 * the account's list in return:
 *
 * - The first sync after signing in has no "last heard", so everything ticked
 *   while signed out counts as a change. That's the merge, and it happens once:
 *   afterwards an old tick here can't bring back what was unticked elsewhere.
 * - A change that couldn't be sent is still a difference next time, even after
 *   closing the browser, so nothing needs to be queued.
 */

export const RETRY_MS = 30_000;

/**
 * Sends one board's changes and returns the account's ticks for it. "signed
 * out" when this person isn't signed in (any more), "refused" when trying
 * again won't help (the thread is gone). Throws when it's worth another try.
 */
export type SendTicks = (
  threadKey: string,
  request: TickChanges & { user: string },
) => Promise<string[] | "signed out" | "refused">;

type Person = { id: string; onSignedOut: () => void };

export function createTickSync(store: TickStore, send: SendTicks) {
  let person: Person | null = null;
  const running = new Map<string, Promise<void>>();
  const again = new Set<string>(); // asked for while one was running
  const retries = new Map<string, ReturnType<typeof setTimeout>>();

  /** What still has to be sent for this board. */
  const unsent = (threadKey: string, user: string): TickChanges => {
    const { ids, account } = store.read(threadKey);
    if (!account) return changesBetween([], ids);
    // Left by someone else who never signed out: not this person's ticks.
    if (account.user !== user) return { ticked: [], unticked: [] };
    return changesBetween(account.saved, ids);
  };

  const hasUnsent = (threadKey: string, user: string) => {
    const { ticked, unticked } = unsent(threadKey, user);
    return ticked.length + unticked.length > 0;
  };

  const retryLater = (threadKey: string) => {
    clearTimeout(retries.get(threadKey));
    retries.set(threadKey, setTimeout(() => void sync(threadKey), RETRY_MS));
  };

  /** One request. Says whether another may follow right away. */
  const syncOnce = async (threadKey: string, user: string): Promise<boolean> => {
    const before = store.read(threadKey);
    let saved: Awaited<ReturnType<SendTicks>>;
    try {
      saved = await send(threadKey, { user, ...unsent(threadKey, user) });
    } catch {
      if (person?.id === user && hasUnsent(threadKey, user)) retryLater(threadKey);
      return false;
    }
    if (person?.id !== user) return false; // signed out meanwhile
    if (saved === "signed out") {
      person.onSignedOut();
      return false;
    }
    if (saved === "refused") return false;

    const now = store.read(threadKey);
    // Signed out (and maybe in as someone else) in another tab.
    if (before.account && now.account?.user !== before.account.user) return false;
    // Keep what was ticked while the request was on its way.
    const ids = applyChanges(saved, changesBetween(before.ids, now.ids));
    store.write(threadKey, { ids, account: { user, saved } });
    return true;
  };

  /** Bring one board up to date, in both directions. Never throws. */
  const sync = (threadKey: string): Promise<void> => {
    const current = running.get(threadKey);
    if (current) {
      again.add(threadKey);
      return current;
    }
    if (!person) return Promise.resolve();
    const { id } = person;
    clearTimeout(retries.get(threadKey));
    const run = (async () => {
      do again.delete(threadKey);
      while ((await syncOnce(threadKey, id)) && again.has(threadKey));
      again.delete(threadKey);
      running.delete(threadKey);
    })();
    running.set(threadKey, run);
    return run;
  };

  return {
    sync,

    /** Who is signed in, according to the server; null when nobody is. */
    setPerson(next: Person | null) {
      person = next;
      if (!next) {
        for (const timer of retries.values()) clearTimeout(timer);
        retries.clear();
      }
    },

    /** Send whatever is still waiting, on any board, before signing out. */
    async sendAll(): Promise<void> {
      const user = person?.id;
      if (!user) return;
      const waiting = store.accountThreads().filter((key) => hasUnsent(key, user));
      await Promise.all([...running.values(), ...waiting.map(sync)]);
    },
  };
}

export type TickSync = ReturnType<typeof createTickSync>;
