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
 * - We keep the client, not a connection promise: the driver connects by itself
 *   on the first query, and gets over an outage later on by itself too. Only a
 *   failed first connection needs help: see `getMongoClient`.
 */

const store = globalThis as typeof globalThis & { __muMongoClient?: MongoClient };

/**
 * Ask for it each time rather than keeping it, because it can be replaced: if
 * the database can't be reached the first time, the driver gives up on the
 * client for good, and every later query would fail at once until the server
 * restarts. So that client is dropped, and the next query gets a new one.
 */
export function getMongoClient(): MongoClient {
  if (!store.__muMongoClient) {
    const client = new MongoClient(env("MONGODB_URI"), {
      maxPoolSize: 10,
      // Fail after 5 s instead of the default 30 s when the database is unreachable.
      serverSelectionTimeoutMS: 5000,
    });
    client.once("topologyClosed", () => {
      if (store.__muMongoClient === client) delete store.__muMongoClient;
    });
    store.__muMongoClient = client;
  }
  return store.__muMongoClient;
}

export function getDb(): Db {
  return getMongoClient().db(databaseName(env("MONGODB_URI")));
}
