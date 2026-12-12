import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { reportThreadAction } from "@/app/[slug]/actions";
import { checkReason, MAX_REASON_LENGTH } from "@/lib/report-fields";
import { household } from "@/lib/report-thread";

const { user, request, threads, archives, reports, counts } = vi.hoisted(() => ({
  user: vi.fn(),
  request: { ip: "203.0.113.7" as string | null },
  threads: { findOne: vi.fn() },
  archives: { findOne: vi.fn() },
  reports: { insertOne: vi.fn() },
  counts: new Map<string, number>(),
}));
vi.mock("@/lib/auth", () => ({ getCurrentUser: user }));
vi.mock("next/headers", () => ({ headers: async () => ({ get: () => request.ip }) }));
vi.mock("next/cache", () => ({ refresh: vi.fn(), io: async () => {} }));
vi.mock("@/lib/db", () => {
  // Counts like the real collection, so the limits are tested for real.
  const limits = {
    findOneAndUpdate: async ({ _id }: { _id: string }) => {
      counts.set(_id, (counts.get(_id) ?? 0) + 1);
      return { count: counts.get(_id) };
    },
    deleteOne: async ({ _id }: { _id: string }) => counts.delete(_id),
  };
  return { getDb: () => ({ collection: (name: string) => ({ threads, archives, reports, limits })[name] }) };
});

const newKey = () => new ObjectId().toHexString();
const KEY = newKey();
const RAHIM = { id: "rahim", name: "Rahim", email: "rahim@example.com", emailVerified: true };
const report = (key = KEY, reason = "Fake deadlines", named = true) => reportThreadAction(key, reason, named);
const saved = () => reports.insertOne.mock.calls.map(([doc]) => doc);

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("BETTER_AUTH_SECRET", "x".repeat(32));
  vi.stubEnv("ADMIN_EMAILS", "");
  vi.useFakeTimers({ now: new Date("2026-12-12T10:05:00Z") });
  counts.clear();
  request.ip = "203.0.113.7";
  user.mockReset().mockResolvedValue(null);
  const board = { ownerId: "creator", editorEmails: [] };
  threads.findOne.mockReset().mockResolvedValue({ ...board, slug: "cse-60-a-3.3" });
  archives.findOne.mockReset().mockResolvedValue(null);
  reports.insertOne.mockReset().mockResolvedValue({});
});

describe("reporting a board", () => {
  it("works signed out, and keeps nothing about the person", async () => {
    expect(await report()).toEqual({ ok: true });
    expect(saved()).toEqual([
      {
        threadId: new ObjectId(KEY),
        path: "/cse-60-a-3.3",
        reason: "Fake deadlines",
        reporterId: null,
        status: "open",
        createdAt: new Date(),
      },
    ]);
    expect([...counts.keys()].join()).not.toContain("203.0.113");
  });

  it("says whose it is when signed in, if the panel told them", async () => {
    user.mockResolvedValue(RAHIM);
    await report();
    await report(newKey(), "Fake deadlines", false);
    expect(saved().map((r) => r.reporterId)).toEqual(["rahim", null]);
  });

  it("works on an archive", async () => {
    threads.findOne.mockResolvedValue(null);
    archives.findOne.mockResolvedValue({ archiveSlug: "cse-60-a-3.3-2026", ownerId: "x", editorEmails: [] });
    expect(await report()).toEqual({ ok: true });
    expect(saved()[0].path).toBe("/archive/cse-60-a-3.3-2026");
  });

  it.each([
    ["an admin", () => user.mockResolvedValue(RAHIM), KEY, /admin/],
    ["a board that's gone", () => threads.findOne.mockResolvedValue(null), KEY, /isn't here/],
    ["a made-up board", () => {}, { $ne: null } as unknown as string, /isn't here/],
  ])("is refused for %s", async (who, arrange, key, message) => {
    if (who === "an admin") {
      // Settings are read once and remembered, so this file uses one admin.
      const permissions = await import("@/lib/permissions");
      vi.spyOn(permissions, "roleFor").mockReturnValueOnce("admin");
    }
    arrange();
    expect(await report(key)).toMatchObject({ ok: false, message: expect.stringMatching(message) });
    expect(saved()).toHaveLength(0);
  });
});

describe("limits on reports", () => {
  it("saves the same board only once an hour", async () => {
    await report();
    expect(await report()).toMatchObject({ ok: false, message: expect.stringMatching(/already reported/) });
    expect(saved()).toHaveLength(1);
    vi.advanceTimersByTime(3600_000);
    expect(await report()).toEqual({ ok: true });
  });

  it("takes 3 an hour from one person, and repeats don't count", async () => {
    for (const key of [KEY, newKey(), newKey()]) {
      expect(await report(key)).toEqual({ ok: true });
      await report(key);
    }
    const fourth = newKey();
    expect(await report(fourth)).toMatchObject({ message: expect.stringMatching(/Try again later/) });
    // Not "already reported": it never was.
    expect(await report(fourth)).toMatchObject({ message: expect.stringMatching(/Try again later/) });
    expect(saved()).toHaveLength(3);

    request.ip = "203.0.113.8";
    expect(await report(fourth)).toEqual({ ok: true });
  });

  it("counts a signed-in person by account, wherever they are", async () => {
    user.mockResolvedValue(RAHIM);
    await report();
    request.ip = "198.51.100.1";
    expect(await report()).toMatchObject({ ok: false });
    user.mockResolvedValue({ ...RAHIM, id: "karim" });
    expect(await report()).toEqual({ ok: true });
  });

  it("still takes a report when the address is missing", async () => {
    request.ip = null;
    expect(await report()).toEqual({ ok: true });
  });

  it("lets someone try again after it couldn't be saved", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    reports.insertOne.mockRejectedValueOnce(new Error("offline"));
    expect(await report()).toMatchObject({ ok: false, message: expect.stringMatching(/didn't work/) });
    expect(await report()).toEqual({ ok: true });
  });
});

describe("household", () => {
  it.each([
    ["203.0.113.7", "203.0.113.7"],
    ["::ffff:203.0.113.7", "203.0.113.7"],
    ["2001:0db8:1:2:aaaa::1", "2001:db8:1:2"],
    ["2001:db8:1:2:3:4:5:6", "2001:db8:1:2"],
    ["2001:db8::1", "2001:db8:0:0"],
    ["::1", "0:0:0:0"],
  ])("%s counts as %s", (ip, same) => expect(household(ip)).toBe(same));
});

describe("checkReason", () => {
  it("tidies the ends and keeps line breaks", () => {
    expect(checkReason("  Wrong dates.\r\nAll of them. ")).toEqual({ ok: true, value: "Wrong dates.\nAll of them." });
  });
  it("needs some text, but not too much", () => {
    expect(checkReason(" \n ").ok).toBe(false);
    expect(checkReason({ $gt: "" }).ok).toBe(false);
    expect(checkReason("ঝ".repeat(MAX_REASON_LENGTH)).ok).toBe(true);
    expect(checkReason("x".repeat(MAX_REASON_LENGTH + 1)).ok).toBe(false);
  });
});
