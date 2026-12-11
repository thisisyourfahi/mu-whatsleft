/**
 * A visitor's ticks ("I've done this"), saved in their own browser.
 *
 * Stored per thread under `mu-whatsleft:ticks:<threadKey>` as a JSON list of
 * task IDs. Plain logic, no React: the hook in components/useTicks.ts wraps
 * it, and tests run it against a fake storage.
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

/** Saved text → task IDs. Anything damaged or unexpected counts as "no ticks". */
export function parseTicks(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter(isValidTickId))];
  } catch {
    return [];
  }
}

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

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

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

  const emit = (threadKey: string) => {
    for (const l of listeners.get(threadKey) ?? []) l();
  };

  const load = (threadKey: string): ReadonlySet<string> =>
    new Set(parseTicks(readRaw(ticksKey(threadKey))));

  const getSnapshot = (threadKey: string): ReadonlySet<string> => {
    let snap = snapshots.get(threadKey);
    if (!snap) {
      snap = load(threadKey);
      snapshots.set(threadKey, snap);
    }
    return snap;
  };

  return {
    getSnapshot,

    toggle(threadKey: string, id: string, liveIds?: Iterable<string>) {
      if (!isValidTickId(id)) {
        // Same rule as loading: never save what can't be read back.
        if (process.env.NODE_ENV !== "production") {
          console.warn(`Tick ignored: task ID must be 1–${MAX_ID_LENGTH} characters.`);
        }
        return;
      }
      const ids = toggleTickIds(getSnapshot(threadKey), id, liveIds);
      writeRaw(ticksKey(threadKey), JSON.stringify(ids));
      snapshots.set(threadKey, new Set(ids));
      emit(threadKey);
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
        snapshots.set(threadKey, load(threadKey));
        emit(threadKey);
      }
    },
  };
}

export type TickStore = ReturnType<typeof createTickStore>;
