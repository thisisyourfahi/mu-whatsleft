import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  addTaskAction,
  changeTaskAction,
  deleteTaskAction,
  shuffleLookAction,
} from "@/app/[slug]/actions";

const { user, threads, limits, refresh } = vi.hoisted(() => ({
  user: vi.fn(),
  threads: { findOne: vi.fn(), updateOne: vi.fn() },
  limits: { findOneAndUpdate: vi.fn() },
  refresh: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ getCurrentUser: user }));
vi.mock("@/lib/db", () => ({
  getDb: () => ({ collection: (name: string) => ({ threads, limits })[name] }),
}));
vi.mock("next/cache", () => ({ refresh, io: async () => {} }));

const _id = new ObjectId();
const KEY = _id.toHexString();
const look = (colSpan: number, rowSpan: number) => ({ colSpan, rowSpan, tilt: 1 });
const thread = {
  _id,
  ownerId: "creator",
  editorEmails: ["editor@example.com"],
  tasks: [
    { id: "t1", look: look(1, 3) },
    { id: "t2", look: look(2, 3) },
    { id: "t3", look: look(3, 3) },
  ],
};
const person = (id: string, email = `${id}@example.com`, emailVerified = true) => ({
  id,
  name: id,
  email,
  emailVerified,
});
const FIELDS = { title: "CT 2", date: "2026-12-15", time: "10:00", course: "", type: "ct", description: "" };

/** The database command of the only write. */
const written = () => {
  expect(threads.updateOne).toHaveBeenCalledTimes(1);
  const [filter, update] = threads.updateOne.mock.calls[0];
  return { filter, update };
};

beforeEach(() => {
  vi.restoreAllMocks();
  user.mockReset().mockResolvedValue(person("creator"));
  threads.findOne.mockReset().mockResolvedValue(thread);
  threads.updateOne.mockReset().mockResolvedValue({ matchedCount: 1 });
  limits.findOneAndUpdate.mockReset().mockResolvedValue({ count: 1 });
  refresh.mockReset();
});

const EDITS = {
  add: () => addTaskAction(KEY, FIELDS),
  change: () => changeTaskAction(KEY, "t1", { title: "New" }),
  shuffle: () => shuffleLookAction(KEY, "t1"),
  delete: () => deleteTaskAction(KEY, "t1"),
};

describe.each(Object.entries(EDITS))("every edit: %s", (_name, run) => {
  it.each([
    ["the creator", person("creator")],
    ["an editor", person("any", "Editor@example.com")],
  ])("works for %s, and tells open boards", async (_who, who) => {
    user.mockResolvedValue(who);
    expect(await run()).toEqual({ ok: true });
    expect(written().update.$inc).toEqual({ version: 1 });
    expect(refresh).toHaveBeenCalled();
  });

  it.each([
    ["someone signed out", null, /signed out/],
    ["a stranger", person("stranger"), /can't edit/],
    ["an unverified editor's address", person("any", "editor@example.com", false), /can't edit/],
  ])("is refused for %s", async (_who, who, message) => {
    user.mockResolvedValue(who);
    expect(await run()).toMatchObject({ ok: false, message: expect.stringMatching(message) });
    expect(threads.updateOne).not.toHaveBeenCalled();
  });

  it("stops after 60 in a minute, counted per person", async () => {
    limits.findOneAndUpdate.mockResolvedValue({ count: 60 });
    expect((await run()).ok).toBe(true);
    threads.updateOne.mockClear();
    limits.findOneAndUpdate.mockResolvedValue({ count: 61 });
    expect(await run()).toMatchObject({ ok: false, message: expect.stringMatching(/minute/) });
    expect(threads.updateOne).not.toHaveBeenCalled();
    expect(limits.findOneAndUpdate.mock.calls[0][0]._id).toMatch(/^edit:creator:\d+$/);
  });

  it("says so when the thread is gone, or the database fails", async () => {
    threads.findOne.mockResolvedValue(null);
    expect(await run()).toMatchObject({ ok: false, message: expect.stringMatching(/isn't here/) });
    vi.spyOn(console, "error").mockImplementation(() => {});
    threads.findOne.mockRejectedValue(new Error("secret details"));
    const failed = await run();
    expect(failed).toMatchObject({ ok: false, message: expect.stringMatching(/try again/) });
    expect(JSON.stringify(failed)).not.toContain("secret");
  });
});

describe("adding", () => {
  it("stores the task with an ID, a size unlike the last 3, and who added it", async () => {
    await addTaskAction(KEY, FIELDS);
    const { filter, update } = written();
    const { tasks: task } = update.$push;
    expect(task).toMatchObject({ title: "CT 2", type: "ct", createdBy: "creator" });
    expect(task.dueAt).toEqual(new Date("2026-12-15T04:00:00Z"));
    expect(task.id).toMatch(/^[\w-]{21}$/);
    expect(thread.tasks.map((t) => `${t.look.colSpan}x${t.look.rowSpan}`)).not.toContain(
      `${task.look.colSpan}x${task.look.rowSpan}`,
    );
    expect(task).not.toHaveProperty("course");
    expect(filter).toEqual({ _id, "tasks.99": { $exists: false } });
  });

  it("says when the board is full", async () => {
    threads.updateOne.mockResolvedValue({ matchedCount: 0 });
    expect(await addTaskAction(KEY, FIELDS)).toMatchObject({ message: expect.stringMatching(/100 tasks/) });
  });

  it("returns what's wrong with the fields, without saving", async () => {
    expect(await addTaskAction(KEY, { ...FIELDS, title: "" })).toEqual({
      ok: false,
      errors: { title: "Give it a name." },
    });
    expect(threads.updateOne).not.toHaveBeenCalled();
  });
});

describe("changing", () => {
  it("writes only what changed, and removes what was emptied", async () => {
    await changeTaskAction(KEY, "t2", { title: "New", course: "" });
    const { filter, update } = written();
    expect(filter).toEqual({ _id, "tasks.id": "t2" });
    expect(update.$set).toEqual({
      "tasks.$.title": "New",
      "tasks.$.updatedAt": expect.any(Date),
      updatedAt: expect.any(Date),
    });
    expect(update.$unset).toEqual({ "tasks.$.course": "" });
  });

  it("saves nothing when nothing changed", async () => {
    expect(await changeTaskAction(KEY, "t2", {})).toEqual({ ok: true });
    expect(threads.updateOne).not.toHaveBeenCalled();
  });

  it("says when someone deleted the task meanwhile", async () => {
    threads.updateOne.mockResolvedValue({ matchedCount: 0 });
    expect(await changeTaskAction(KEY, "t2", { title: "New" })).toMatchObject({
      message: expect.stringMatching(/deleted/),
    });
  });
});

describe("shuffling", () => {
  it("never gives the same size again, nor one of the two cards before it", async () => {
    for (let i = 0; i < 50; i++) {
      threads.updateOne.mockClear();
      await shuffleLookAction(KEY, "t3");
      const { colSpan, rowSpan } = written().update.$set["tasks.$.look"];
      expect(["1x3", "2x3", "3x3"]).not.toContain(`${colSpan}x${rowSpan}`);
    }
  });

  it("says when the task is gone", async () => {
    expect((await shuffleLookAction(KEY, "gone")).ok).toBe(false);
    expect(threads.updateOne).not.toHaveBeenCalled();
  });
});

describe("deleting", () => {
  it("is fine when someone else was first", async () => {
    threads.updateOne.mockResolvedValue({ matchedCount: 0 });
    expect(await deleteTaskAction(KEY, "t1")).toEqual({ ok: true });
  });
});

describe("made-up requests", () => {
  const command = { $ne: null } as unknown as string;

  it("can't use a database command as the task or thread", async () => {
    for (const result of [
      await deleteTaskAction(KEY, command),
      await changeTaskAction(KEY, command, { title: "x" }),
      await shuffleLookAction(KEY, command),
      await deleteTaskAction(command, "t1"),
      await addTaskAction(command, FIELDS),
    ]) {
      expect(result.ok).toBe(false);
    }
    expect(threads.updateOne).not.toHaveBeenCalled();
  });
});
