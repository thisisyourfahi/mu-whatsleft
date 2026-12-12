import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTickSync, RETRY_MS, type SendTicks } from "@/lib/tick-sync";
import { applyChanges, createTickStore } from "@/lib/ticks";
import { fakeStorage } from "./stubs/storage";

// Several devices and one stand-in server. The server does what
// lib/save-ticks.ts does: apply the changes, return the whole list.

const BOARD = "60a";
let accounts: Record<string, string[]>; // by user
let online: boolean;

beforeEach(() => {
  accounts = {};
  online = true;
});
afterEach(() => {
  vi.useRealTimers();
});

function device(storage = fakeStorage()) {
  let session: string | null = null; // the sign-in cookie
  const store = createTickStore(() => storage);
  const send = vi.fn<SendTicks>(async (_board, { user, ...changes }) => {
    if (!online) throw new Error("offline");
    if (session !== user) return "signed out";
    return (accounts[user] = applyChanges(accounts[user] ?? [], changes));
  });
  const sync = createTickSync(store, send);
  const onSignedOut = vi.fn();
  return {
    storage,
    store,
    send,
    sync,
    onSignedOut,
    ticks: () => [...store.getSnapshot(BOARD)].sort(),
    setSession: (user: string | null) => (session = user),
    /** Come back from Google, or open the board while signed in. */
    async open(user: string) {
      session = user;
      sync.setPerson({ id: user, onSignedOut });
      await sync.sync(BOARD);
    },
    toggle(id: string) {
      store.toggle(BOARD, id);
      return sync.sync(BOARD);
    },
    signOut() {
      session = null;
      sync.setPerson(null);
      store.forgetAccount();
    },
  };
}

describe("signed out", () => {
  it("sends nothing at all", async () => {
    const laptop = device();
    await laptop.toggle("t1");
    expect(laptop.ticks()).toEqual(["t1"]);
    expect(laptop.send).not.toHaveBeenCalled();
  });
});

describe("signing in", () => {
  it("merges the ticks made before into the account's", async () => {
    accounts.rahim = ["phone"];
    const laptop = device();
    await laptop.toggle("laptop");
    await laptop.open("rahim");
    expect(laptop.ticks()).toEqual(["laptop", "phone"]);
    expect([...accounts.rahim].sort()).toEqual(["laptop", "phone"]);
  });

  it("merges once: what's unticked elsewhere doesn't come back", async () => {
    const laptop = device();
    const phone = device();
    await laptop.toggle("t1");
    await laptop.open("rahim");
    await phone.open("rahim");
    expect(phone.ticks()).toEqual(["t1"]);

    await phone.toggle("t1");
    await laptop.open("rahim");
    expect(laptop.ticks()).toEqual([]);
    expect(accounts.rahim).toEqual([]);
  });
});

describe("ticking while signed in", () => {
  it("shows at once, before the account has answered", async () => {
    const laptop = device();
    await laptop.open("rahim");
    const saving = laptop.toggle("t1");
    expect(laptop.ticks()).toEqual(["t1"]);
    await saving;
    expect(accounts.rahim).toEqual(["t1"]);
  });

  it("loses nothing when several follow quickly, and doesn't send one request each", async () => {
    const laptop = device();
    await laptop.open("rahim");
    laptop.send.mockClear();
    await Promise.all(["t1", "t2", "t3", "t1"].map((id) => laptop.toggle(id)));
    expect(laptop.ticks()).toEqual(["t2", "t3"]);
    expect([...accounts.rahim].sort()).toEqual(["t2", "t3"]);
    expect(laptop.send).toHaveBeenCalledTimes(2);
  });

  it("keeps both when two devices tick different things", async () => {
    const laptop = device();
    const phone = device();
    await laptop.open("rahim");
    await phone.open("rahim");
    await Promise.all([laptop.toggle("a"), phone.toggle("b")]);
    await laptop.sync.sync(BOARD);
    await phone.sync.sync(BOARD);
    expect(laptop.ticks()).toEqual(["a", "b"]);
    expect(phone.ticks()).toEqual(["a", "b"]);
  });
});

describe("a bad connection", () => {
  it("keeps the change here and sends it when tried again", async () => {
    vi.useFakeTimers();
    const laptop = device();
    await laptop.open("rahim");
    online = false;
    await laptop.toggle("t1");
    expect(laptop.ticks()).toEqual(["t1"]);
    expect(accounts.rahim).toEqual([]);

    online = true;
    await vi.advanceTimersByTimeAsync(RETRY_MS);
    expect(accounts.rahim).toEqual(["t1"]);
  });

  it("doesn't keep trying when there's nothing to send", async () => {
    vi.useFakeTimers();
    online = false;
    const laptop = device();
    await laptop.open("rahim");
    await vi.advanceTimersByTimeAsync(RETRY_MS * 5);
    expect(laptop.send).toHaveBeenCalledTimes(1);
  });

  it("still sends an untick after the browser was closed", async () => {
    accounts.rahim = ["t1", "t2"];
    const before = device();
    await before.open("rahim");
    online = false;
    await before.toggle("t1");
    before.sync.setPerson(null); // the page is gone

    online = true;
    const reopened = device(before.storage);
    expect(reopened.ticks()).toEqual(["t2"]);
    await reopened.open("rahim");
    expect(accounts.rahim).toEqual(["t2"]);
    expect(reopened.ticks()).toEqual(["t2"]);
  });
});

describe("signing out", () => {
  it("leaves nothing here, and the ticks come back with the next sign-in", async () => {
    const lab = device();
    await lab.open("rahim");
    await lab.toggle("t1");
    lab.signOut();
    expect(lab.ticks()).toEqual([]);
    expect(lab.storage.data.size).toBe(0);

    await lab.open("karim");
    expect(lab.ticks()).toEqual([]);
    expect(accounts.karim).toEqual([]);
    lab.signOut();

    await lab.open("rahim");
    expect(lab.ticks()).toEqual(["t1"]);
  });

  it("sends what was still waiting first, whichever board it's on", async () => {
    vi.useFakeTimers();
    const lab = device();
    await lab.open("rahim");
    online = false;
    await lab.toggle("t1");
    online = true;
    await lab.sync.sendAll();
    expect(accounts.rahim).toEqual(["t1"]);
  });

  it("ignores an answer that arrives afterwards", async () => {
    const lab = device();
    await lab.open("rahim");
    const saving = lab.toggle("t1");
    lab.signOut();
    await saving;
    expect(lab.storage.data.size).toBe(0);
    expect(lab.ticks()).toEqual([]);
  });

  it("ignores it too when the signing out happened in another tab", async () => {
    const tab = device();
    await tab.open("rahim");
    const saving = tab.toggle("t1");
    createTickStore(() => tab.storage).forgetAccount();
    await saving;
    expect(tab.storage.data.size).toBe(0);
  });
});

describe("someone else's ticks", () => {
  it("never go into the next person's account when the first never signed out", async () => {
    const lab = device();
    await lab.open("rahim");
    online = false;
    await lab.toggle("rahims"); // not even sent yet
    online = true;
    lab.sync.setPerson(null);

    accounts.karim = ["karims"];
    await lab.open("karim");
    expect(lab.ticks()).toEqual(["karims"]);
    expect(accounts.karim).toEqual(["karims"]);
  });

  it("an old tab finds out that its person has signed out", async () => {
    const tab = device();
    await tab.open("rahim");
    tab.setSession("karim");
    await tab.toggle("t1");
    expect(tab.onSignedOut).toHaveBeenCalledTimes(1);
    expect(accounts.karim).toBeUndefined();
  });
});

describe("when the sign-in runs out", () => {
  it("the ticks stay, and new ones are sent at the next sign-in", async () => {
    const phone = device();
    await phone.open("rahim");
    await phone.toggle("t1");
    phone.sync.setPerson(null);
    phone.setSession(null);

    await phone.toggle("t2");
    expect(phone.ticks()).toEqual(["t1", "t2"]);
    await phone.open("rahim");
    expect([...accounts.rahim].sort()).toEqual(["t1", "t2"]);
  });
});
