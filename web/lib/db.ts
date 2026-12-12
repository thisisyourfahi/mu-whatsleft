import "server-only";
import { MongoClient, type Db } from "mongodb";
import { databaseName } from "./db-schema";
import { env } from "./env";

/**
 * The app's one shared database connection (used by app data and, from T4.1,
 * by sign-in).
 *
 * - Created on first use, so pages that need no database (like /demo) work
 *   without MONGODB_URI.
 * - Kept on globalThis: during development Next.js reloads this file after
 *   every edit, and each reload would otherwise open another connection pool.
 * - We keep the client, not a connection promise. The driver connects by
 *   itself on the first query and tries again on the next one, so a brief
 *   outage doesn't leave the app stuck with a failed connection.
 */

const store = globalThis as typeof globalThis & { __muMongoClient?: MongoClient };

export function getMongoClient(): MongoClient {
  store.__muMongoClient ??= new MongoClient(env("MONGODB_URI"), {
    maxPoolSize: 10,
    // Fail after 5 s instead of the default 30 s when the database is unreachable.
    serverSelectionTimeoutMS: 5000,
  });
  return store.__muMongoClient;
}

export function getDb(): Db {
  return getMongoClient().db(databaseName(env("MONGODB_URI")));
}
