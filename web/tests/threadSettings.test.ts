import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  addEditorAction,
  deleteThreadAction,
  loadSettingsAction,
  removeEditorAction,
  renameThreadAction,
} from "@/app/[slug]/actions";

const { user, threads, ticks, limits, refresh, transaction } = vi.hoisted(() => ({
  user: vi.fn(),
  threads: { findOne: vi.fn(), updateOne: vi.fn(), deleteOne: vi.fn() },
  ticks: { deleteMany: vi.fn() },
  limits: { findOneAndUpdate: vi.fn() },
  refresh: vi.fn(),
  transaction: { withTransaction: (work: () => unknown) => work() },
}));
vi.mock("@/lib/auth", () => ({ getCurrentUser: user }));
vi.mock("@/lib/db", () => ({
  getDb: () => ({ collection: (name: string) => ({ threads, ticks, limits })[name] }),
  getMongoClient: () => ({ withSession: (work: (s: unknown) => unknown) => work(transaction) }),
}));
vi.mock("next/cache", () => ({ refresh, io: async () => {} }));

const _id = new ObjectId();
const KEY = _id.toHexString();
const SLUG = "cse-60-a-3.3";
const thread = {
  _id,
  slug: SLUG,
  ownerId: "creator",
  editorEmails: ["editor@example.com"],
  tasks: [{ id: "t1" }, { id: "t2" }],
};
const person = (id: string, email = `${id}@example.com`, emailVerified = true) => ({
  id,
  name: id,
  email,
  emailVerified,
});
const CREATOR = person("creator");
const EDITOR = person("any", "Editor@example.com");

const written = () => {
  expect(threads.updateOne).toHaveBeenCalledTimes(1);
  const [filter, update] = threads.updateOne.mock.calls[0];
  return { filter, update };
};
const nothingChanged = () => {
  for (const write of [threads.updateOne, threads.deleteOne, ticks.deleteMany]) {
    expect(write).not.toHaveBeenCalled();
  }
};

beforeEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.stubEnv("ADMIN_EMAILS", "");
  user.mockReset().mockResolvedValue(CREATOR);
  threads.findOne.mockReset().mockResolvedValue(thread);
  threads.updateOne.mockReset().mockResolvedValue({ matchedCount: 1 });
  threads.deleteOne.mockReset().mockResolvedValue({ deletedCount: 1 });
  ticks.deleteMany.mockReset().mockResolvedValue({ deletedCount: 3 });
  limits.findOneAndUpdate.mockReset().mockResolvedValue({ count: 1 });
  refresh.mockReset();
});

const CHANGES = {
  rename: () => renameThreadAction(KEY, "60A"),
  add: () => addEditorAction(KEY, "new@example.com"),
  remove: () => removeEditorAction(KEY, "editor@example.com"),
};
const ALL = { ...CHANGES, delete: () => deleteThreadAction(KEY, SLUG) };

describe.each(Object.entries(CHANGES))("%s", (_name, run) => {
  it.each([
    ["the creator", CREATOR],
    ["an editor", EDITOR],
  ])("works for %s, and tells open boards", async (_who, who) => {
    user.mockResolvedValue(who);
    expect(await run()).toEqual({ ok: true });
    expect(written().update.$inc).toEqual({ version: 1 });
    expect(refresh).toHaveBeenCalled();
  });
});

describe.each(Object.entries(ALL))("%s is refused", (_name, run) => {
  it.each([
    ["someone signed out", null, /signed out/],
    ["a stranger", person("stranger"), /can't edit/],
    ["an unverified editor's address", person("any", "editor@example.com", false), /can't edit/],
  ])("for %s", async (_who, who, message) => {
    user.mockResolvedValue(who);
    expect(await run()).toMatchObject({ ok: false, message: expect.stringMatching(message) });
    nothingChanged();
  });

  it("when the board is gone, or over the limit", async () => {
    threads.findOne.mockResolvedValue(null);
    expect(await run()).toMatchObject({ ok: false, message: expect.stringMatching(/isn't here/) });
    limits.findOneAndUpdate.mockResolvedValue({ count: 61 });
    expect(await run()).toMatchObject({ ok: false, message: expect.stringMatching(/lot of edits/) });
    nothingChanged();
  });
});

describe("loading the settings", () => {
  it("gives the creator everything but asks for nobody's account", async () => {
    expect(await loadSettingsAction(KEY)).toEqual({
      ok: true,
      settings: {
        slug: SLUG,
        title: "",
        editors: ["editor@example.com"],
        yourEmail: null,
        canDelete: true,
        tasks: 2,
      },
    });
  });

  it("tells an editor which address is theirs, and never who the creator is", async () => {
    user.mockResolvedValue(EDITOR);
    const result = await loadSettingsAction(KEY);
    expect(result).toMatchObject({ settings: { yourEmail: "editor@example.com", canDelete: false } });
    expect(JSON.stringify(result)).not.toContain("creator");
  });

  it.each([
    ["signed out", null],
    ["a stranger", person("stranger")],
    ["an unverified address", person("any", "editor@example.com", false)],
  ])("shows no addresses to someone who may not edit: %s", async (_who, who) => {
    user.mockResolvedValue(who);
    const result = await loadSettingsAction(KEY);
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain("@");
  });

  it("survives a database problem and a key that isn't one", async () => {
    expect((await loadSettingsAction({ $ne: null } as unknown as string)).ok).toBe(false);
    vi.spyOn(console, "error").mockImplementation(() => {});
    threads.findOne.mockRejectedValue(new Error("down"));
    expect(await loadSettingsAction(KEY)).toMatchObject({ ok: false, message: expect.any(String) });
  });
});

describe("the title", () => {
  it("is saved tidied, and removed when empty", async () => {
    await renameThreadAction(KEY, "  60A   rocks ");
    expect(written().update.$set).toMatchObject({ title: "60A rocks" });
    threads.updateOne.mockClear();
    await renameThreadAction(KEY, "  ");
    expect(written().update).toMatchObject({ $unset: { title: "" } });
    expect(written().update.$set).not.toHaveProperty("title");
  });
  it("can't be too long", async () => {
    expect((await renameThreadAction(KEY, "x".repeat(41))).ok).toBe(false);
    nothingChanged();
  });
});

describe("editors", () => {
  it("are added in lowercase, once, and only while there's room", async () => {
    await addEditorAction(KEY, " New@Example.com ");
    const { filter, update } = written();
    expect(update.$addToSet).toEqual({ editorEmails: "new@example.com" });
    expect(filter.$or).toContainEqual({ "editorEmails.19": { $exists: false } });

    threads.updateOne.mockResolvedValue({ matchedCount: 0 });
    expect(await addEditorAction(KEY, "one-more@example.com")).toMatchObject({
      message: expect.stringMatching(/20 editors/),
    });
  });

  it("don't include the creator", async () => {
    expect(await addEditorAction(KEY, "Creator@example.com")).toMatchObject({
      ok: false,
      message: expect.stringMatching(/That's you/),
    });
    nothingChanged();
  });

  it("can only be an address, not a database command", async () => {
    for (const bad of ["", "rahim", { $ne: "" }, ["a@example.com"]]) {
      expect((await addEditorAction(KEY, bad as string)).ok).toBe(false);
      expect((await removeEditorAction(KEY, bad as string)).ok).toBe(false);
    }
    nothingChanged();
  });

  it("can be removed, even by themselves", async () => {
    user.mockResolvedValue(EDITOR);
    await removeEditorAction(KEY, "Editor@example.com");
    expect(written().update.$pull).toEqual({ editorEmails: "editor@example.com" });
  });
});

describe("deleting the board", () => {
  it("takes everyone's ticks with it, both or neither", async () => {
    expect(await deleteThreadAction(KEY, SLUG)).toEqual({ ok: true });
    expect(threads.deleteOne).toHaveBeenCalledWith({ _id }, { session: transaction });
    expect(ticks.deleteMany).toHaveBeenCalledWith({ threadKey: KEY }, { session: transaction });
    // The page goes to the homepage instead of showing "nobody has made this".
    expect(refresh).not.toHaveBeenCalled();
  });

  it("needs the board's own address", async () => {
    for (const typed of ["", "cse-60-b-3.3", undefined, { $ne: "" }]) {
      expect(await deleteThreadAction(KEY, typed as string)).toMatchObject({ ok: false });
    }
    nothingChanged();
  });

  it("isn't for editors, but is for admins", async () => {
    user.mockResolvedValue(EDITOR);
    expect((await deleteThreadAction(KEY, SLUG)).ok).toBe(false);
    nothingChanged();
    vi.stubEnv("ADMIN_EMAILS", "boss@example.com");
    user.mockResolvedValue(person("boss"));
    expect((await deleteThreadAction(KEY, SLUG)).ok).toBe(true);
  });
});
