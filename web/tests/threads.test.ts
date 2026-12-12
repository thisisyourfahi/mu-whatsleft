import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getArchive, getThreadBySlug, getThreadVersion, latestArchiveFor } from "@/lib/threads";

// A stand-in database that returns whole documents, private fields included,
// as if the query had forgotten to leave them out. So these tests check the
// second safety net: what the loaders build from a document.
const { findOne, collection } = vi.hoisted(() => {
  const findOne = vi.fn();
  return { findOne, collection: vi.fn(() => ({ findOne })) };
});
vi.mock("@/lib/db", () => ({ getDb: () => ({ collection }) }));

const HOUR = 3600 * 1000;
const _id = new ObjectId();
const fromNow = (hours: number) => new Date(Date.now() + hours * HOUR);

const task = (id: string, hours: number, extra: object = {}) => ({
  id,
  title: `Task ${id}`,
  dueAt: fromNow(hours),
  look: { colSpan: 1, rowSpan: 3, tilt: 1.2 },
  createdBy: "user-secret-id",
  createdAt: fromNow(-100),
  updatedAt: fromNow(-100),
  ...extra,
});

const people = { ownerId: "owner-secret-id", editorEmails: ["private@example.com"] };

const threadDoc = {
  _id,
  slug: "60a-3.1",
  title: "60A · 3.1",
  ...people,
  version: 7,
  createdAt: fromNow(-500),
  updatedAt: fromNow(-1),
  tasks: [
    task("later", 72, { course: "CSE 331", type: "exam", description: "Room 402" }),
    task("soon", 2, { course: null, type: null, description: null }),
    task("gone", -25),
    task("times-up", -1),
  ],
};

const archiveDoc = {
  _id,
  archiveSlug: "60a-3.1-2026",
  originalSlug: "60a-3.1",
  ...people,
  archivedAt: fromNow(-1),
  tasks: [task("b", -100), task("a", -200)],
};

beforeEach(() => {
  findOne.mockReset();
  collection.mockClear();
});

describe("getThreadBySlug", () => {
  it("returns tasks in deadline order, without those over 24 h past due", async () => {
    findOne.mockResolvedValue(threadDoc);
    const thread = await getThreadBySlug("60a-3.1");
    expect(thread?.tasks.map((t) => t.id)).toEqual(["times-up", "soon", "later"]);
    expect(thread).toMatchObject({ key: _id.toHexString(), slug: "60a-3.1", version: 7 });
  });

  it("never includes the owner, editors' emails or who added a task", async () => {
    findOne.mockResolvedValue({ ...threadDoc, addedLater: "also-private" });
    const thread = await getThreadBySlug("60a-3.1");
    expect(JSON.stringify(thread)).not.toMatch(/secret|private|createdBy|ownerId|editorEmails/);
    expect(Object.keys(thread!).sort()).toEqual(["key", "slug", "tasks", "title", "version"]);
  });

  it("doesn't even ask the database for them", async () => {
    findOne.mockResolvedValue(threadDoc);
    await getThreadBySlug("60a-3.1");
    expect(collection).toHaveBeenCalledWith("threads");
    expect(findOne).toHaveBeenCalledWith(
      { slug: "60a-3.1" },
      { projection: { ownerId: 0, editorEmails: 0, "tasks.createdBy": 0 } },
    );
  });

  it("keeps optional task details, and treats a stored null as missing", async () => {
    findOne.mockResolvedValue(threadDoc);
    const tasks = (await getThreadBySlug("60a-3.1"))!.tasks;
    expect(tasks.find((t) => t.id === "later")).toMatchObject({
      course: "CSE 331",
      type: "exam",
      description: "Room 402",
    });
    const soon = tasks.find((t) => t.id === "soon")!;
    expect([soon.course, soon.type, soon.description]).toEqual([undefined, undefined, undefined]);
  });

  it("returns null when there's no such thread", async () => {
    findOne.mockResolvedValue(null);
    expect(await getThreadBySlug("nope")).toBeNull();
  });
});

describe("getThreadVersion", () => {
  it("fetches only the version, and returns only that and the thread's key", async () => {
    findOne.mockResolvedValue(threadDoc);
    expect(await getThreadVersion("60a-3.1")).toEqual({ key: _id.toHexString(), version: 7 });
    expect(findOne).toHaveBeenCalledWith({ slug: "60a-3.1" }, { projection: { version: 1 } });
  });

  it("returns null when the thread is gone", async () => {
    findOne.mockResolvedValue(null);
    expect(await getThreadVersion("60a-3.1")).toBeNull();
  });
});

describe("getArchive", () => {
  it("keeps every task, however old, in deadline order, with nothing private", async () => {
    findOne.mockResolvedValue(archiveDoc);
    const archive = await getArchive("60a-3.1-2026");
    expect(archive?.tasks.map((t) => t.id)).toEqual(["a", "b"]);
    expect(archive?.key).toBe(_id.toHexString());
    expect(JSON.stringify(archive)).not.toMatch(/secret|private|createdBy|ownerId|editorEmails/);
  });

  it("returns null when there's no such archive", async () => {
    findOne.mockResolvedValue(null);
    expect(await getArchive("nope")).toBeNull();
  });
});

describe("latestArchiveFor", () => {
  it("asks for the newest archive of that address", async () => {
    findOne.mockResolvedValue(archiveDoc);
    const latest = await latestArchiveFor("60a-3.1");
    expect(findOne.mock.calls[0][0]).toEqual({ originalSlug: "60a-3.1" });
    expect(findOne.mock.calls[0][1]).toMatchObject({ sort: { archivedAt: -1 } });
    expect(latest).toEqual({
      archiveSlug: "60a-3.1-2026",
      title: undefined,
      archivedAt: archiveDoc.archivedAt,
    });
  });

  it("returns null when the address was never archived", async () => {
    findOne.mockResolvedValue(null);
    expect(await latestArchiveFor("60a")).toBeNull();
  });
});
