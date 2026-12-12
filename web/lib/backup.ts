import { BSON, type Document } from "mongodb";

/**
 * What a backup file contains, and how it's written and read.
 * Used by scripts/db-backup.mts and scripts/db-restore.mts.
 *
 * Everything in the database is included unless it's listed here, so a
 * collection added later can't be forgotten.
 */

/**
 * Sign-in sessions and one-time codes are secret, and people just sign in
 * again. Counts for limits are out of date within the hour.
 */
const LEFT_OUT: ReadonlySet<string> = new Set(["session", "verification", "limits"]);

/** Google tokens and the like, stored by Better Auth on each account. */
const SECRET_FIELDS: Readonly<Record<string, readonly string[]>> = {
  account: ["accessToken", "refreshToken", "idToken", "password"],
};

export const isBackedUp = (collection: string) =>
  !LEFT_OUT.has(collection) && !collection.startsWith("system.");

export function withoutSecrets(collection: string, doc: Document): Document {
  const secret = SECRET_FIELDS[collection] ?? [];
  return Object.fromEntries(Object.entries(doc).filter(([field]) => !secret.includes(field)));
}

export type Backup = {
  format: 1;
  database: string;
  savedAt: Date;
  collections: Record<string, Document[]>;
};

// EJSON is MongoDB's JSON: it keeps dates and IDs as what they are. Plain JSON
// would turn them into text, and a restored deadline would no longer be a date.
const { EJSON } = BSON;

export const toText = (value: unknown) => EJSON.stringify(value as Document, { relaxed: false });

export function parseBackup(text: string): Backup {
  const backup = EJSON.parse(text) as Partial<Backup>;
  if (backup.format !== 1 || !backup.collections) throw new Error("This isn't a backup file.");
  return backup as Backup;
}
