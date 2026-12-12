/**
 * A visitor's ticks ("I've done this"), saved in their own browser.
 *
 * Stored per thread under `mu-whatsleft:ticks:<threadKey>`, as JSON:
 * - signed out: a list of task IDs.
 * - in step with an account: `{ ids, account: { user, saved } }`, where `saved`
 *   is what the account had when we last heard from it. Whatever differs
 *   between the two still has to be sent (lib/tick-sync.ts does that).
 *
 * Plain logic, no React: the hooks in components/useTicks.ts wrap it, and
 * tests run it against a fake storage.
 */

export const TICKS_PREFIX = "mu-whatsleft:ticks:";
export const ticksKey = (threadKey: string) => TICKS_PREFIX + threadKey;

/** Task IDs are short (nanoid: 21 chars); anything longer is junk. */
export const MAX_ID_LENGTH = 64;

/**
 * The one rule for what counts as a task ID. Used both when saving and when
 * loading, so anything that can be saved is always read back.
 */
export function isValidTickId(x: unknown): x is string {
  return typeof x === "string" && x.length > 0 && x.length <= MAX_ID_LENGTH;
}

export type Ticks = {
  ids: string[];
  account?: { user: string; saved: string[] };
};

const validIds = (list: unknown[]) => [...new Set(list.filter(isValidTickId))];

/** Saved text → ticks. Anything damaged or unexpected counts as "no ticks". */
export function parseTicks(raw: string | null | undefined): Ticks {
  if (!raw) return { ids: [] };
  try {
    const value = JSON.parse(raw);
    if (Array.isArray(value)) return { ids: validIds(value) };
    const { ids, account } = value;
    if (!Array.isArray(ids) || !Array.isArray(account.saved) || typeof account.user !== "string") {
      return { ids: [] };
    }
    return { ids: validIds(ids), account: { user: account.user, saved: validIds(account.saved) } };
  } catch {
    return { ids: [] };
  }
}

const toText = ({ ids, account }: Ticks) => JSON.stringify(account ? { ids, account } : ids);

/** What to do to one list of ticks to get another. */
export type TickChanges = { ticked: string[]; unticked: string[] };

export const changesBetween = (before: string[], after: string[]): TickChanges => ({
  ticked: after.filter((id) => !before.includes(id)),
  unticked: before.filter((id) => !after.includes(id)),
});

export const applyChanges = (ids: string[], { ticked, unticked }: TickChanges): string[] => [
  ...new Set([...ids.filter((id) => !unticked.includes(id)), ...ticked]),
];

/**
 * Tick or untick `id`. If `liveIds` is given (the tasks currently on the
 * board), ticks for tasks no longer there are dropped at the same time, so
 * saved data doesn't pile up over semesters.
 *
 * An invalid ID is refused up front (the ticks come back unchanged), rather
 * than being saved and then silently dropped on the next load.
 */
export function toggleTickIds(
  current: Iterable<string>,
  id: string,
  liveIds?: Iterable<string>,
): string[] {
  if (!isValidTickId(id)) return [...current];
  const next = new Set(current);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  if (liveIds) {
    const live = new Set(liveIds);
    for (const t of next) if (!live.has(t)) next.delete(t);
  }
  return [...next];
}

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

/**
 * Keeps each thread's ticks in memory and in the browser's storage.
 *
 * - `getStorage` is called once, lazily. If it throws, returns null, or the
 *   storage refuses writes (some private modes), ticks still work for this
 *   visit, kept in memory only.
 * - `getSnapshot` returns the same Set object until that thread's ticks
 *   change (React's useSyncExternalStore needs that).
 */
export function createTickStore(getStorage: () => StorageLike | null) {
  let storage: StorageLike | null | undefined; // undefined = not checked yet
  const memory = new Map<string, string>(); // writes the storage refused
  const snapshots = new Map<string, ReadonlySet<string>>();
  const listeners = new Map<string, Set<() => void>>();

  const usableStorage = (): StorageLike | null => {
    if (storage !== undefined) return storage;
    try {
      const s = getStorage();
      if (s) {
        const probe = `${TICKS_PREFIX}__probe`;
        s.setItem(probe, "1");
        s.removeItem(probe);
      }
      storage = s;
    } catch {
      storage = null;
    }
    return storage;
  };

  const readRaw = (key: string): string | null => {
    if (memory.has(key)) return memory.get(key) ?? null;
    const s = usableStorage();
    if (!s) return null;
    try {
      return s.getItem(key);
    } catch {
      return null;
    }
  };

  const writeRaw = (key: string, value: string) => {
    const s = usableStorage();
    if (s) {
      try {
        s.setItem(key, value);
        memory.delete(key);
        return;
      } catch {
        // full or blocked: fall through to memory
      }
    }
    memory.set(key, value);
  };

  /** Show these ticks, if they differ from what's shown now. */
  const show = (threadKey: string, ids: string[]) => {
    const shown = snapshots.get(threadKey);
    if (shown?.size === ids.length && ids.every((id) => shown.has(id))) return;
    snapshots.set(threadKey, new Set(ids));
    for (const l of listeners.get(threadKey) ?? []) l();
  };

  const read = (threadKey: string): Ticks => parseTicks(readRaw(ticksKey(threadKey)));

  const write = (threadKey: string, ticks: Ticks) => {
    writeRaw(ticksKey(threadKey), toText(ticks));
    show(threadKey, ticks.ids);
  };

  /** Threads whose ticks here belong to an account. */
  const accountThreads = (): string[] => {
    const keys = new Set(memory.keys());
    const s = usableStorage();
    for (let i = 0; i < (s?.length ?? 0); i++) keys.add(s!.key(i) ?? "");
    return [...keys]
      .filter((key) => key.startsWith(TICKS_PREFIX))
      .map((key) => key.slice(TICKS_PREFIX.length))
      .filter((threadKey) => read(threadKey).account);
  };

  return {
    read,
    write,
    accountThreads,

    getSnapshot(threadKey: string): ReadonlySet<string> {
      let snap = snapshots.get(threadKey);
      if (!snap) {
        snap = new Set(read(threadKey).ids);
        snapshots.set(threadKey, snap);
      }
      return snap;
    },

    toggle(threadKey: string, id: string, liveIds?: Iterable<string>) {
      if (!isValidTickId(id)) {
        // Same rule as loading: never save what can't be read back.
        if (process.env.NODE_ENV !== "production") {
          console.warn(`Tick ignored: task ID must be 1–${MAX_ID_LENGTH} characters.`);
        }
        return;
      }
      const { ids, account } = read(threadKey);
      // An account's ticks are tidied by the server, which knows every task.
      // This page may not have heard of the newest ones yet, and would untick
      // them on all of this person's devices.
      write(threadKey, { ids: toggleTickIds(ids, id, account ? undefined : liveIds), account });
    },

    /** Signed out: leave nothing of the account's for the next person here. */
    forgetAccount() {
      for (const threadKey of accountThreads()) {
        const key = ticksKey(threadKey);
        memory.delete(key);
        try {
          usableStorage()?.removeItem(key);
        } catch {
          // blocked since: nothing was saved there either
        }
        show(threadKey, []);
      }
    },

    subscribe(threadKey: string, listener: () => void): () => void {
      let set = listeners.get(threadKey);
      if (!set) listeners.set(threadKey, (set = new Set()));
      set.add(listener);
      return () => {
        set.delete(listener);
      };
    },

    /**
     * Another tab changed storage (the browser's "storage" event).
     * `storageKey` null means storage was cleared: reload every thread.
     */
    refreshFromStorage(storageKey: string | null) {
      const threadKeys =
        storageKey === null
          ? [...snapshots.keys()]
          : storageKey.startsWith(TICKS_PREFIX)
            ? [storageKey.slice(TICKS_PREFIX.length)]
            : [];
      for (const threadKey of threadKeys) {
        memory.delete(ticksKey(threadKey));
        show(threadKey, read(threadKey).ids);
      }
    },
  };
}

export type TickStore = ReturnType<typeof createTickStore>;
