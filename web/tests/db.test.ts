import type { Db } from "mongodb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { databaseName, DEFAULT_DB_NAME, ensureIndexes, INDEXES } from "@/lib/db-schema";

// No real database here: a MongoClient doesn't connect until its first query,
// and the one test that does query only talks to this computer.
// `npm run db:setup` checks the real one.

describe("databaseName", () => {
  it.each([
    ["mongodb+srv://u:p@c.abc.mongodb.net/mu-whatsleft", "mu-whatsleft"],
    ["mongodb+srv://u:p@c.abc.mongodb.net/other-db?retryWrites=true", "other-db"],
    ["mongodb://localhost:27017/dev", "dev"],
  ])("uses the database in the connection string: %s", (uri, name) => {
    expect(databaseName(uri)).toBe(name);
  });

  it.each([
    "mongodb+srv://u:p@c.abc.mongodb.net",
    "mongodb+srv://u:p@c.abc.mongodb.net/",
    "mongodb+srv://u:p@c.abc.mongodb.net/?retryWrites=true&w=majority", // as copied from Atlas
    "mongodb+srv://u:p@c.abc.mongodb.net?appName=a/b",
  ])("falls back to ours, not MongoDB's \"test\": %s", (uri) => {
    expect(databaseName(uri)).toBe(DEFAULT_DB_NAME);
  });
});

describe("ensureIndexes", () => {
  it("creates every collection's indexes", async () => {
    const created: Record<string, unknown> = {};
    const db = {
      collection: (name: string) => ({
        createIndexes: async (indexes: unknown) => void (created[name] = indexes),
      }),
    } as unknown as Db;
    await ensureIndexes(db);
    expect(created).toEqual(INDEXES);
  });

  it("makes thread URLs, archive URLs and each person's ticks unique", () => {
    const unique = Object.entries(INDEXES).flatMap(([name, list]) =>
      list.filter((i) => i.unique).map((i) => `${name}: ${Object.keys(i.key).join("+")}`),
    );
    expect(unique).toEqual([
      "threads: slug",
      "archives: archiveSlug",
      "ticks: userId+threadKey",
      "user: email",
      "account: providerId+accountId",
      "session: token",
    ]);
  });
});

describe("shared connection", () => {
  const store = globalThis as { __muMongoClient?: unknown };
  const load = () => import("@/lib/db");

  beforeEach(() => {
    vi.resetModules();
    delete store.__muMongoClient;
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    delete store.__muMongoClient;
  });

  it("uses one client however often it's asked for", async () => {
    vi.stubEnv("MONGODB_URI", "mongodb://localhost:27017/dev");
    const { getDb, getMongoClient } = await load();
    expect(getMongoClient()).toBe(getMongoClient());
    expect(getDb().databaseName).toBe("dev");
  });

  it("keeps the same client when Next.js reloads the file in development", async () => {
    vi.stubEnv("MONGODB_URI", "mongodb://localhost:27017/dev");
    const before = (await load()).getMongoClient();
    vi.resetModules();
    const reloaded = await load();
    expect(reloaded.getMongoClient()).toBe(before);
  });

  it("only needs MONGODB_URI once it's used, and then says what's missing", async () => {
    vi.stubEnv("MONGODB_URI", "");
    const { getDb } = await load(); // importing alone is fine
    expect(() => getDb()).toThrow(/Missing environment variable MONGODB_URI/);
  });

  it("starts over with a new client when the first connection failed", async () => {
    vi.stubEnv("MONGODB_URI", "mongodb://127.0.0.1:1/dev"); // nothing answers there
    const { getDb, getMongoClient } = await load();
    const first = getMongoClient();
    await expect(getDb().collection("threads").findOne({})).rejects.toThrow();
    expect(getMongoClient()).not.toBe(first);
  }, 10_000); // the failure itself takes 5 s
});
