import { describe, expect, it, vi } from "vitest";
import {
  createTickStore,
  isValidTickId,
  MAX_ID_LENGTH,
  parseTicks,
  ticksKey,
  toggleTickIds,
} from "@/lib/ticks";
import { fakeStorage } from "./stubs/storage";

describe("parseTicks", () => {
  it("reads a saved list of task IDs", () => {
    expect(parseTicks('["a","b"]')).toEqual({ ids: ["a", "b"] });
  });

  it("reads ticks that belong to an account", () => {
    const ticks = { ids: ["a", "b"], account: { user: "rahim", saved: ["a"] } };
    expect(parseTicks(JSON.stringify(ticks))).toEqual(ticks);
  });

  it.each([null, undefined, "", "not json", "{}", '"a"', "42", "null", '{"ids":["a"]}', '{"ids":["a"],"account":{"user":"rahim"}}'])(
    "treats damaged or unexpected data (%s) as no ticks",
    (raw) => {
      expect(parseTicks(raw)).toEqual({ ids: [] });
    },
  );

  it("keeps only sensible IDs and drops duplicates", () => {
    const tooLong = "x".repeat(65);
    expect(parseTicks(JSON.stringify(["a", 1, null, "", tooLong, "a", "b"]))).toEqual({ ids: ["a", "b"] });
  });
});

describe("toggleTickIds", () => {
  it("ticks and unticks", () => {
    expect(toggleTickIds([], "a")).toEqual(["a"]);
    expect(toggleTickIds(["a", "b"], "a")).toEqual(["b"]);
  });

  it("drops ticks for tasks no longer on the board", () => {
    expect(toggleTickIds(["gone", "b"], "c", ["b", "c"])).toEqual(["b", "c"]);
  });

  it("doesn't keep a tick for a task that isn't on the board", () => {
    expect(toggleTickIds([], "gone", ["a"])).toEqual([]);
  });
});

describe("saving and loading agree on what a task ID is", () => {
  const atLimit = "x".repeat(MAX_ID_LENGTH);
  const overLimit = "x".repeat(MAX_ID_LENGTH + 1);
  const eightyChars =
    "Lab Report 3: implement and benchmark AVL vs red-black trees on 1M random keys!!";

  it("accepts real-looking IDs up to the limit", () => {
    expect(isValidTickId("V1StGXR8_Z5jdHi6B-myT")).toBe(true); // a nanoid
    expect(isValidTickId(atLimit)).toBe(true);
  });

  it.each([
    { label: "an empty ID", id: "" },
    { label: `${MAX_ID_LENGTH + 1} characters`, id: overLimit },
    { label: "the 80-character Lab Report 3 title", id: eightyChars },
  ])("rejects $label", ({ id }) => {
    expect(isValidTickId(id)).toBe(false);
  });

  it("every ID that gets saved is read back after a reload", () => {
    const storage = fakeStorage();
    const ids = ["s1", "V1StGXR8_Z5jdHi6B-myT", atLimit];
    const store = createTickStore(() => storage);
    for (const id of ids) store.toggle("60a", id);

    const reloaded = createTickStore(() => storage);
    expect([...reloaded.getSnapshot("60a")]).toEqual(ids);
  });

  it("refuses an invalid ID up front instead of losing it on reload (the Lab Report 3 bug)", () => {
    const storage = fakeStorage();
    const store = createTickStore(() => storage);
    const listener = vi.fn();
    store.subscribe("60a", listener);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    store.toggle("60a", eightyChars);

    expect(store.getSnapshot("60a").size).toBe(0); // not shown as ticked
    expect(storage.data.has(ticksKey("60a"))).toBe(false); // nothing saved
    expect(listener).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("toggleTickIds leaves the ticks unchanged for an invalid ID", () => {
    expect(toggleTickIds(["a"], overLimit)).toEqual(["a"]);
  });
});

describe("tick store", () => {
  it("saves ticks per thread and reads them back after a reload", () => {
    const storage = fakeStorage();
    const first = createTickStore(() => storage);
    first.toggle("60a", "t1");
    first.toggle("60a", "t2");
    first.toggle("61b", "t9");

    expect(storage.data.get(ticksKey("60a"))).toBe('["t1","t2"]');

    // A new page load: a fresh store over the same storage.
    const reloaded = createTickStore(() => storage);
    expect([...reloaded.getSnapshot("60a")]).toEqual(["t1", "t2"]);
    expect([...reloaded.getSnapshot("61b")]).toEqual(["t9"]);
    expect(reloaded.getSnapshot("other").size).toBe(0);
  });

  it("returns the same Set until that thread's ticks change", () => {
    const store = createTickStore(() => fakeStorage());
    const a = store.getSnapshot("60a");
    expect(store.getSnapshot("60a")).toBe(a);
    store.toggle("60a", "t1");
    const b = store.getSnapshot("60a");
    expect(b).not.toBe(a);
    expect(store.getSnapshot("60a")).toBe(b);
  });

  it("tells only that thread's listeners about a change", () => {
    const store = createTickStore(() => fakeStorage());
    const onA = vi.fn();
    const onB = vi.fn();
    const offA = store.subscribe("60a", onA);
    store.subscribe("61b", onB);
    store.toggle("60a", "t1");
    expect(onA).toHaveBeenCalledTimes(1);
    expect(onB).not.toHaveBeenCalled();
    offA();
    store.toggle("60a", "t1");
    expect(onA).toHaveBeenCalledTimes(1);
  });

  it("tidies ticks for tasks no longer on the board when toggling", () => {
    const storage = fakeStorage({ [ticksKey("60a")]: '["old","t1"]' });
    const store = createTickStore(() => storage);
    store.toggle("60a", "t2", ["t1", "t2"]);
    expect(storage.data.get(ticksKey("60a"))).toBe('["t1","t2"]');
  });

  it("ignores damaged saved data instead of crashing", () => {
    const store = createTickStore(() => fakeStorage({ [ticksKey("60a")]: "{broken" }));
    expect(store.getSnapshot("60a").size).toBe(0);
    store.toggle("60a", "t1");
    expect([...store.getSnapshot("60a")]).toEqual(["t1"]);
  });

  it("still works for this visit when storage is unavailable", () => {
    const store = createTickStore(() => {
      throw new Error("SecurityError: storage disabled");
    });
    store.toggle("60a", "t1");
    expect([...store.getSnapshot("60a")]).toEqual(["t1"]);
  });

  it("still works when storage refuses writes (private mode / full)", () => {
    const storage = fakeStorage();
    storage.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    const store = createTickStore(() => storage);
    store.toggle("60a", "t1");
    store.toggle("60a", "t2");
    expect([...store.getSnapshot("60a")]).toEqual(["t1", "t2"]);
  });

  it("picks up a change made in another tab", () => {
    const storage = fakeStorage();
    const thisTab = createTickStore(() => storage);
    const otherTab = createTickStore(() => storage);
    const listener = vi.fn();
    thisTab.subscribe("60a", listener);
    expect(thisTab.getSnapshot("60a").size).toBe(0);

    otherTab.toggle("60a", "t1");
    // The browser fires a "storage" event in this tab with the changed key.
    thisTab.refreshFromStorage(ticksKey("60a"));

    expect(listener).toHaveBeenCalledTimes(1);
    expect([...thisTab.getSnapshot("60a")]).toEqual(["t1"]);
  });

  it("ignores storage events for other keys, and reloads all on a clear", () => {
    const storage = fakeStorage({ [ticksKey("60a")]: '["t1"]' });
    const store = createTickStore(() => storage);
    const listener = vi.fn();
    store.subscribe("60a", listener);
    store.getSnapshot("60a");

    store.refreshFromStorage("some-other-site-key");
    expect(listener).not.toHaveBeenCalled();

    storage.data.clear();
    store.refreshFromStorage(null); // storage.clear() in another tab
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot("60a").size).toBe(0);
  });

  it("doesn't tidy an account's ticks: this page may not know the newest tasks yet", () => {
    const store = createTickStore(() => fakeStorage());
    store.write("60a", { ids: ["newest"], account: { user: "rahim", saved: ["newest"] } });
    store.toggle("60a", "t1", ["t1", "t2"]);
    expect(store.read("60a")).toEqual({
      ids: ["newest", "t1"],
      account: { user: "rahim", saved: ["newest"] },
    });
  });

  it("forgets an account's ticks on every board, and nothing else", () => {
    const storage = fakeStorage({ "someone-elses-key": "x", [ticksKey("61b")]: '["mine"]' });
    const store = createTickStore(() => storage);
    const account = { user: "rahim", saved: [] };
    store.write("60a", { ids: ["t1"], account });
    store.write("60c", { ids: ["t2"], account });
    const listener = vi.fn();
    store.subscribe("60a", listener);

    store.forgetAccount();

    expect([...storage.data.keys()]).toEqual(["someone-elses-key", ticksKey("61b")]);
    expect(store.getSnapshot("60a").size).toBe(0);
    expect(listener).toHaveBeenCalledTimes(1);
    expect([...store.getSnapshot("61b")]).toEqual(["mine"]);
  });

  it("forgets them too when storage is blocked and they're only in memory", () => {
    const store = createTickStore(() => null);
    store.write("60a", { ids: ["t1"], account: { user: "rahim", saved: [] } });
    store.forgetAccount();
    expect(store.read("60a")).toEqual({ ids: [] });
  });
});
