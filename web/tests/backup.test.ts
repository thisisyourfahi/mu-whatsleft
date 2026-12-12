import { ObjectId } from "mongodb";
import { describe, expect, it } from "vitest";
import { isBackedUp, parseBackup, toText, withoutSecrets, type Backup } from "@/lib/backup";

describe("what goes in a backup", () => {
  it.each(["threads", "archives", "ticks", "reports", "user", "account", "something-new"])(
    "includes %s",
    (name) => expect(isBackedUp(name)).toBe(true),
  );

  it.each(["session", "verification", "limits", "system.views"])("leaves out %s", (name) =>
    expect(isBackedUp(name)).toBe(false),
  );

  it("keeps who an account belongs to, without its Google tokens", () => {
    const account = {
      _id: 1,
      userId: "u1",
      providerId: "google",
      accountId: "g1",
      accessToken: "secret-a",
      refreshToken: "secret-b",
      idToken: "secret-c",
      password: "secret-d",
    };
    expect(withoutSecrets("account", account)).toEqual({
      _id: 1,
      userId: "u1",
      providerId: "google",
      accountId: "g1",
    });
  });

  it("leaves other collections untouched", () => {
    const thread = { _id: 1, slug: "60a", password: "a task could be called this" };
    expect(withoutSecrets("threads", thread)).toEqual(thread);
  });
});

describe("the backup file", () => {
  it("gives back real dates, IDs and numbers, and Bangla text", () => {
    const _id = new ObjectId();
    const dueAt = new Date("2026-12-14T04:00:00Z");
    const backup: Backup = {
      format: 1,
      database: "mu-whatsleft",
      savedAt: new Date("2026-12-12T08:30:05Z"),
      collections: {
        threads: [{ _id, title: "৬০এ · 3.3 \"quoted\"\nnew line", version: 5, tasks: [{ dueAt, look: { tilt: -1.5 } }] }],
        ticks: [],
      },
    };
    const back = parseBackup(toText(backup));
    const thread = back.collections.threads[0];
    expect(toText(back)).toBe(toText(backup));
    expect(thread._id).toBeInstanceOf(ObjectId);
    expect(thread.tasks[0].dueAt).toEqual(dueAt);
    expect(back.savedAt).toEqual(backup.savedAt);
  });

  it.each(['{"hello": 1}', '{"format": 2, "collections": {}}', "[]"])(
    "refuses a file that isn't a backup: %s",
    (text) => expect(() => parseBackup(text)).toThrow("This isn't a backup file."),
  );
});
