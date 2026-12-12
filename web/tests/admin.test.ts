import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteAnyBoardAction, dismissReportsAction, takeOverAction } from "@/app/admin/actions";
import { findAnyBoard, getAdmin, getReportedBoards, type Admin } from "@/lib/admin";
import { addressIn } from "@/lib/slug";

vi.hoisted(() => {
  // Read once and remembered, so it's set before anything loads.
  process.env.ADMIN_EMAILS = "boss@example.com";
});

type Doc = Record<string, unknown>;
const { user, refresh, data, writes, transaction } = vi.hoisted(() => ({
  user: vi.fn(),
  refresh: vi.fn(),
  /** What each collection holds. */
  data: {} as Record<string, Doc[]>,
  writes: vi.fn(),
  transaction: { withTransaction: (work: () => unknown) => work() },
}));
vi.mock("@/lib/auth", () => ({ getCurrentUser: user }));
vi.mock("next/cache", () => ({ refresh, io: async () => {} }));
vi.mock("@/lib/db", () => {
  const same = (a: unknown, b: unknown) => String(a) === String(b);
  const fits = (doc: Doc, filter: Doc) =>
    Object.entries(filter).every(([field, wanted]) => {
      const anyOf = (wanted as { $in?: unknown[] }).$in;
      return anyOf ? anyOf.some((w) => same(doc[field], w)) : same(doc[field], wanted);
    });
  const collection = (name: string) => {
    const matching = (filter: Doc) => (data[name] ?? []).filter((doc) => fits(doc, filter));
    const write = (kind: string) => async (filter: Doc, update?: unknown) => {
      writes(`${name}.${kind}`, filter, update);
      return { matchedCount: matching(filter).length };
    };
    return {
      findOne: async (filter: Doc) => matching(filter)[0] ?? null,
      find: (filter: Doc) => {
        const cursor = { sort: () => cursor, limit: () => cursor, toArray: async () => matching(filter) };
        return cursor;
      },
      updateOne: write("updateOne"),
      updateMany: write("updateMany"),
      deleteOne: write("deleteOne"),
      deleteMany: write("deleteMany"),
    };
  };
  return {
    getDb: () => ({ collection }),
    getMongoClient: () => ({ withSession: (work: (s: unknown) => unknown) => work(transaction) }),
  };
});

const person = (id: string, email = `${id}@example.com`, emailVerified = true) => ({ id, name: id, email, emailVerified });
const BOSS = person("boss");
const admin = () => getAdmin() as Promise<Admin>;

const [THREAD, ARCHIVE, GONE] = [new ObjectId(), new ObjectId(), new ObjectId()];
const RAHIM = new ObjectId();
const report = (threadId: ObjectId, reason: string, more: Doc = {}) => ({
  _id: new ObjectId(),
  threadId,
  path: "/cse-61-b-1.1",
  reason,
  reporterId: null,
  status: "open",
  createdAt: new Date("2026-12-12T10:00:00Z"),
  ...more,
});
const written = () => Object.fromEntries(writes.mock.calls.map(([what, filter, update]) => [what, { filter, update }]));

beforeEach(() => {
  vi.restoreAllMocks();
  vi.useFakeTimers({ now: new Date("2026-12-12T12:00:00Z") });
  user.mockReset().mockResolvedValue(BOSS);
  refresh.mockReset();
  writes.mockReset();
  data.threads = [{ _id: THREAD, slug: "cse-60-a-3.3", ownerId: "creator", tasks: [{ id: "a" }, { id: "b" }] }];
  data.archives = [
    { _id: ARCHIVE, archiveSlug: "cse-60-a-3.2-2026", originalSlug: "cse-60-a-3.2", title: "Old", ownerId: "x", tasks: [] },
  ];
  data.user = [{ _id: RAHIM, name: "Rahim", email: "rahim@example.com" }];
  data.reports = [
    report(THREAD, "Fake", { reporterId: RAHIM.toHexString() }),
    report(ARCHIVE, "Rude"),
    report(THREAD, "Really fake", { reporterId: new ObjectId().toHexString() }),
    report(GONE, "Spam"),
  ];
});

describe("only admins", () => {
  const ACTIONS = {
    dismiss: () => dismissReportsAction([String(data.reports[0]._id)]),
    "take over": () => takeOverAction(THREAD.toHexString()),
    delete: () => deleteAnyBoardAction(THREAD.toHexString(), "cse-60-a-3.3"),
  };
  describe.each([
    ["someone signed out", null],
    ["someone else", person("rahim")],
    ["the board's creator", person("creator")],
    ["an admin's address that Google hasn't verified", person("x", "boss@example.com", false)],
  ])("%s", (_who, who) => {
    it("isn't one", async () => {
      user.mockResolvedValue(who);
      expect(await getAdmin()).toBeNull();
    });
    it.each(Object.entries(ACTIONS))("can't %s", async (_name, run) => {
      user.mockResolvedValue(who);
      expect(await run()).toMatchObject({ ok: false, message: expect.stringMatching(/Only admins/) });
      expect(writes).not.toHaveBeenCalled();
    });
  });
});

describe("the list of reports", () => {
  it("is grouped by board, wherever the board is now", async () => {
    const boards = await getReportedBoards(await admin());
    expect(boards.map((b) => [b.kind, b.title, b.path, b.tasks, b.reports.map((r) => r.reason)])).toEqual([
      ["thread", "CSE 60A · 3.3", "/cse-60-a-3.3", 2, ["Fake", "Really fake"]],
      ["archive", "Old", "/archive/cse-60-a-3.2-2026", 0, ["Rude"]],
      ["gone", "/cse-61-b-1.1", "/cse-61-b-1.1", 0, ["Spam"]],
    ]);
  });

  it("says who sent each one, if we know", async () => {
    const [thread, archive] = await getReportedBoards(await admin());
    expect(thread.reports.map((r) => r.from)).toEqual([
      { name: "Rahim", email: "rahim@example.com" },
      "deleted-account",
    ]);
    expect(archive.reports[0].from).toBe("signed-out");
  });

  it("never includes who made a board", async () => {
    expect(JSON.stringify(await getReportedBoards(await admin()))).not.toContain("creator");
  });
});

describe("opening any board", () => {
  it("finds a board or an archive, reported or not", async () => {
    data.reports = [];
    expect(await findAnyBoard(await admin(), "/cse-60-a-3.3")).toMatchObject({ kind: "thread", reports: [] });
    expect(await findAnyBoard(await admin(), "cse-60-a-3.2-2026")).toMatchObject({ kind: "archive" });
    expect(await findAnyBoard(await admin(), "cse-60-a-4.1")).toBeNull();
  });

  it.each([
    ["cse-60-a-3.3", "cse-60-a-3.3"],
    [" /CSE-60-A-3.3/ ", "cse-60-a-3.3"],
    ["https://mu-whatsleft.com/cse-60-a-3.3?x=1#top", "cse-60-a-3.3"],
    ["localhost:3000/archive/cse-60-a-3.3-2026-2", "cse-60-a-3.3-2026-2"],
    ["", null],
    ["/admin", null],
    ["cse-60-a-9.9", null],
    ["cse-60-a-3.3-", null],
  ])("reads %j as %j", (typed, address) => expect(addressIn(typed)).toBe(address));
});

// 90 days later
const EXPIRES = new Date("2027-03-12T12:00:00Z");

describe("dismissing", () => {
  it("closes only the reports the admin saw, and has them deleted later", async () => {
    const seen = data.reports[0]._id as ObjectId;
    expect(await dismissReportsAction([seen.toHexString(), "nonsense"])).toEqual({ ok: true });
    const { filter, update } = written()["reports.updateMany"];
    expect(filter).toEqual({ _id: { $in: [seen] }, status: "open" });
    expect(update).toEqual({ $set: { status: "dismissed", expiresAt: EXPIRES } });
    expect(refresh).toHaveBeenCalled();
  });

  it("ignores anything that isn't a list", async () => {
    await dismissReportsAction({ $ne: null } as unknown as string[]);
    expect(written()["reports.updateMany"].filter).toMatchObject({ _id: { $in: [] } });
  });
});

describe("taking over", () => {
  it("makes the admin the creator and removes everyone else", async () => {
    expect(await takeOverAction(THREAD.toHexString())).toEqual({ ok: true });
    expect(written()["threads.updateOne"].update).toEqual({
      $set: { ownerId: "boss", editorEmails: [], updatedAt: new Date() },
      $inc: { version: 1 }, // open boards notice
    });
    expect(written()["reports.updateMany"]).toEqual({
      filter: { threadId: THREAD, status: "open" },
      update: { $set: { status: "actioned", expiresAt: EXPIRES } },
    });
  });

  it.each([
    ["an archive", ARCHIVE.toHexString()],
    ["a board that's gone", GONE.toHexString()],
    ["a made-up one", "x"],
  ])("doesn't work on %s", async (_what, key) => {
    expect(await takeOverAction(key)).toMatchObject({ ok: false, message: expect.stringMatching(/isn't here/) });
    expect(written()["reports.updateMany"]).toBeUndefined();
  });
});

describe("deleting", () => {
  it.each([
    ["a board", THREAD, "/cse-60-a-3.3"],
    ["an archive", ARCHIVE, "cse-60-a-3.2-2026"],
  ])("removes %s, its ticks, and closes its reports", async (_what, _id, typed) => {
    expect(await deleteAnyBoardAction(_id.toHexString(), typed)).toEqual({ ok: true });
    const w = written();
    expect(w["threads.deleteOne"].filter).toEqual({ _id });
    expect(w["archives.deleteOne"].filter).toEqual({ _id });
    expect(w["ticks.deleteMany"].filter).toEqual({ threadKey: _id.toHexString() });
    expect(w["reports.updateMany"].filter).toEqual({ threadId: _id, status: "open" });
  });

  it.each([
    ["the wrong address", THREAD, "cse-60-a-3.2", /isn't this board's address/],
    ["no address", THREAD, "", /isn't this board's address/],
    ["a board that's gone", GONE, "cse-60-a-3.3", /isn't here/],
  ])("is refused with %s", async (_what, _id, typed, message) => {
    expect(await deleteAnyBoardAction(_id.toHexString(), typed)).toMatchObject({
      ok: false,
      message: expect.stringMatching(message),
    });
    expect(writes).not.toHaveBeenCalled();
  });

  it("says so when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    writes.mockImplementationOnce(() => {
      throw new Error("offline");
    });
    expect(await deleteAnyBoardAction(THREAD.toHexString(), "cse-60-a-3.3")).toMatchObject({
      ok: false,
      message: expect.stringMatching(/didn't work/),
    });
  });
});
