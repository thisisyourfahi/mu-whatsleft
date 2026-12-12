import { MongoClient, type Db } from "mongodb";
import { databaseName } from "../lib/db-schema.ts";

/** Never print a password, even if an error message contains the address. */
const redact = (text: string) => text.replace(/\/\/[^/\s]*@/g, "//***@");

/**
 * Shared by the command-line scripts: connect using MONGODB_URI, run `work`,
 * disconnect, and turn connection problems into a hint on what to check.
 */
export async function withDb(work: (db: Db) => Promise<void>): Promise<void> {
  let client: MongoClient | undefined;
  try {
    const uri = process.env.MONGODB_URI?.trim();
    if (!uri) {
      throw new Error("MONGODB_URI is not set. Add it to web/.env.local (see web/.env.example).");
    }
    client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
    const db = client.db(databaseName(uri));
    await db.command({ ping: 1 });
    console.log(`Connected. Database: ${db.databaseName}`);
    await work(db);
  } catch (error) {
    const message = redact(error instanceof Error ? error.message : String(error));
    console.error(`Failed: ${message}`);
    if (/auth/i.test(message)) {
      console.error("Check the username and password in MONGODB_URI (Atlas > Database Access).");
    } else if (/timed out|ENOTFOUND|ECONNREFUSED|querySrv|selection/i.test(message)) {
      console.error("Check the cluster address, and that Atlas > Network Access allows your IP.");
    }
    process.exitCode = 1;
  } finally {
    await client?.close();
  }
}
