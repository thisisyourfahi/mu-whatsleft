import type { Db, IndexDescription } from "mongodb";

/**
 * What the database looks like: its name and its indexes.
 *
 * Kept apart from lib/db.ts (which is server-only) so command-line scripts
 * such as scripts/db-setup.mts can use it too.
 */

export const DEFAULT_DB_NAME = "mu-whatsleft";

/**
 * The database named in a connection string, or ours if it names none.
 * (MongoDB's own fallback is a database called "test", which is an easy way
 * to end up with data in the wrong place.)
 */
export function databaseName(uri: string): string {
  const path = /^mongodb(?:\+srv)?:\/\/[^/?]+\/([^?]*)/.exec(uri)?.[1];
  return path ? decodeURIComponent(path) : DEFAULT_DB_NAME;
}

/**
 * Indexes per collection. The unique ones are rules, not just speed-ups:
 * they stop two threads from taking the same URL even when two people press
 * "Create" at the same moment.
 *
 * `expireAfterSeconds: 0` lets MongoDB delete each document at its expiresAt.
 */
export const INDEXES: Readonly<Record<string, IndexDescription[]>> = {
  threads: [
    { key: { slug: 1 }, unique: true },
    { key: { ownerId: 1 } },
    { key: { editorEmails: 1 } },
  ],
  archives: [
    { key: { archiveSlug: 1 }, unique: true },
    { key: { originalSlug: 1 } },
    { key: { ownerId: 1 } },
    { key: { editorEmails: 1 } },
  ],
  ticks: [{ key: { userId: 1, threadKey: 1 }, unique: true }],
  reports: [
    { key: { status: 1, createdAt: 1 } },
    // Only those that were dealt with have an expiresAt; open ones stay.
    { key: { expiresAt: 1 }, expireAfterSeconds: 0 },
  ],
  /** How often people did something lately (lib/limits.ts); deleted automatically. */
  limits: [{ key: { expiresAt: 1 }, expireAfterSeconds: 0 }],

  // Better Auth's collections (T4.1); its MongoDB adapter creates no indexes.
  user: [{ key: { email: 1 }, unique: true }],
  account: [{ key: { providerId: 1, accountId: 1 }, unique: true }, { key: { userId: 1 } }],
  session: [
    { key: { token: 1 }, unique: true },
    { key: { userId: 1 } },
    { key: { expiresAt: 1 }, expireAfterSeconds: 0 },
  ],
  verification: [{ key: { identifier: 1 } }, { key: { expiresAt: 1 }, expireAfterSeconds: 0 }],
};

/** Create any missing indexes (and their collections). Safe to run again. */
export async function ensureIndexes(db: Db): Promise<void> {
  await Promise.all(
    Object.entries(INDEXES).map(([name, indexes]) => db.collection(name).createIndexes(indexes)),
  );
}
