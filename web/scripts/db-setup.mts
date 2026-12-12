// Checks the database connection and creates any missing indexes.
// Run with `npm run db:setup` (reads web/.env.local). Safe to run again.

import { MongoClient } from "mongodb";
import { databaseName, ensureIndexes, INDEXES } from "../lib/db-schema.ts";

/** Never print a password, even if an error message contains the address. */
const redact = (text: string) => text.replace(/\/\/[^/\s]*@/g, "//***@");

async function main() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI is not set. Add it to web/.env.local (see web/.env.example).");
  }

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
  try {
    const db = client.db(databaseName(uri));
    await db.command({ ping: 1 });
    console.log(`Connected. Database: ${db.databaseName}`);

    await ensureIndexes(db);
    for (const name of Object.keys(INDEXES)) {
      const indexes = await db.collection(name).indexes();
      const list = indexes
        .filter((i) => i.name !== "_id_")
        .map((i) => Object.keys(i.key).join(" + ") + (i.unique ? " (unique)" : ""));
      console.log(`  ${name}: ${list.join(", ")}`);
    }
    console.log("Indexes are in place.");
  } finally {
    await client.close();
  }
}

main().catch((error: unknown) => {
  const message = redact(error instanceof Error ? error.message : String(error));
  console.error(`Database setup failed: ${message}`);
  if (/auth/i.test(message)) {
    console.error("Check the username and password in MONGODB_URI (Atlas > Database Access).");
  } else if (/timed out|ENOTFOUND|ECONNREFUSED|querySrv|selection/i.test(message)) {
    console.error("Check the cluster address, and that Atlas > Network Access allows your IP.");
  }
  process.exitCode = 1;
});
