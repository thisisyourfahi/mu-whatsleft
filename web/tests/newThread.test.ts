import { MongoServerError } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createThreadAction } from "@/app/new/actions";
import { failedHref } from "@/lib/auth-client";
import { checkNewThread, newThreadHref, readFields, type NewThreadFields } from "@/lib/new-thread";

const { user, countDocuments, insertOne } = vi.hoisted(() => ({
  user: vi.fn(),
  countDocuments: vi.fn(),
  insertOne: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ getCurrentUser: user }));
vi.mock("@/lib/db", () => ({
  getDb: () => ({ collection: () => ({ countDocuments, insertOne }) }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirected to ${to}`); // like the real one, it never returns
  },
}));

const GOOD: NewThreadFields = {
  department: "cse",
  batch: "60",
  section: "b",
  semester: "3.3",
  title: "",
};

describe("checkNewThread", () => {
  it("accepts good fields, and tidies what was typed", () => {
    expect(checkNewThread(GOOD)).toEqual({ ok: true, slug: "cse-60-b-3.3", title: undefined });
    expect(checkNewThread({ ...GOOD, batch: " 60", section: "B", title: "  60B \n final  term " })).toEqual({
      ok: true,
      slug: "cse-60-b-3.3",
      title: "60B final term",
    });
  });

  it("names every wrong field, and only those", () => {
    const errorsFor = (wrong: Partial<NewThreadFields>) => {
      const checked = checkNewThread({ ...GOOD, ...wrong });
      return checked.ok ? [] : Object.keys(checked.errors).sort();
    };
    expect(errorsFor({ department: "" })).toEqual(["department"]);
    expect(errorsFor({ department: "abc" })).toEqual(["department"]);
    expect(errorsFor({ batch: "sixty" })).toEqual(["batch"]);
    expect(errorsFor({ batch: "0" })).toEqual(["batch"]);
    expect(errorsFor({ section: "AB" })).toEqual(["section"]);
    expect(errorsFor({ semester: "5.1" })).toEqual(["semester"]);
    expect(errorsFor({ title: "x".repeat(41) })).toEqual(["title"]);
    expect(errorsFor({ department: "", batch: "", section: "", semester: "" })).toEqual([
      "batch",
      "department",
      "section",
      "semester",
    ]);
  });

  it("can't be tricked by one field containing several parts", () => {
    expect(checkNewThread({ ...GOOD, batch: "60-b-3.3", section: "", semester: "" }).ok).toBe(false);
    expect(checkNewThread({ ...GOOD, department: "cse-60", batch: "b" }).ok).toBe(false);
  });

  it("allows a 40-character title in Bangla", () => {
    expect(checkNewThread({ ...GOOD, title: "ক".repeat(40) }).ok).toBe(true);
  });
});

describe("carrying the fields through sign-in", () => {
  it("puts them in the address and reads the same ones back", () => {
    const fields = { ...GOOD, title: "60B · what's left? & more" };
    const href = newThreadHref(fields);
    const params = new URL(href, "http://localhost").searchParams;
    expect(readFields((name) => params.get(name))).toEqual(fields);
    const failed = new URL(failedHref(href), "http://localhost").searchParams;
    expect(readFields((name) => failed.get(name))).toEqual(fields);
    expect(failed.get("signin")).toBe("failed");
  });

  it("leaves out empty fields, and copes with odd input", () => {
    expect(newThreadHref({})).toBe("/new");
    expect(newThreadHref({ department: "cse", title: "" })).toBe("/new?department=cse");
    expect(failedHref("/cse-60-a-3.3")).toBe("/cse-60-a-3.3?signin=failed");
    expect(readFields(() => ["a", "b"]).batch).toBe(""); // ?batch=a&batch=b
    expect(readFields(() => undefined).title).toBe("");
  });
});

describe("createThreadAction", () => {
  const submit = (fields: Partial<NewThreadFields> = {}) => {
    const form = new FormData();
    for (const [name, value] of Object.entries({ ...GOOD, ...fields })) form.set(name, value);
    form.set("ownerId", "someone-else"); // sent by a cheater; must be ignored
    return createThreadAction({}, form);
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    user.mockReset().mockResolvedValue({ id: "me", name: "Me", email: "me@example.com" });
    countDocuments.mockReset().mockResolvedValue(0);
    insertOne.mockReset().mockResolvedValue({});
  });

  it("creates an empty thread owned by the signed-in person, and goes there", async () => {
    await expect(submit({ title: "60B" })).rejects.toThrow("redirected to /cse-60-b-3.3");
    expect(insertOne.mock.calls[0][0]).toMatchObject({
      slug: "cse-60-b-3.3",
      title: "60B",
      ownerId: "me",
      editorEmails: [],
      tasks: [],
      version: 1,
    });
  });

  it("stores no title at all when there isn't one", async () => {
    await expect(submit()).rejects.toThrow("redirected");
    expect(insertOne.mock.calls[0][0]).not.toHaveProperty("title");
  });

  it("refuses when signed out, without touching the database", async () => {
    user.mockResolvedValue(null);
    expect((await submit()).message).toMatch(/signed out/);
    expect(countDocuments).not.toHaveBeenCalled();
    expect(insertOne).not.toHaveBeenCalled();
  });

  it("refuses wrong fields sent past our form", async () => {
    expect((await submit({ semester: "9.9" })).errors).toEqual({ semester: "Choose a semester." });
    expect(insertOne).not.toHaveBeenCalled();
  });

  it("says when the address is taken", async () => {
    insertOne.mockRejectedValue(new MongoServerError({ message: "duplicate", code: 11000 }));
    expect(await submit()).toEqual({ taken: "cse-60-b-3.3" });
  });

  it("stops at 10 threads per person", async () => {
    countDocuments.mockResolvedValue(9);
    await expect(submit()).rejects.toThrow("redirected");
    countDocuments.mockResolvedValue(10);
    expect((await submit()).message).toMatch(/already have 10 threads/);
    expect(countDocuments).toHaveBeenCalledWith({ ownerId: "me" });
    expect(insertOne).toHaveBeenCalledTimes(1);
  });

  it("gives a calm message when the database is down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    insertOne.mockRejectedValue(new Error("connection lost to secret-host"));
    expect((await submit()).message).toBe("That didn't work. Please try again in a moment.");
  });
});
