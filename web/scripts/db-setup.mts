// Checks the database connection and creates any missing indexes.
// Run with `npm run db:setup` (reads web/.env.local). Safe to run again.

import { ensureIndexes, INDEXES } from "../lib/db-schema.ts";
import { withDb } from "./with-db.mts";

await withDb(async (db) => {
  await ensureIndexes(db);
  for (const name of Object.keys(INDEXES)) {
    const indexes = await db.collection(name).indexes();
    const list = indexes
      .filter((i) => i.name !== "_id_")
      .map((i) => Object.keys(i.key).join(" + ") + (i.unique ? " (unique)" : ""));
    console.log(`  ${name}: ${list.join(", ")}`);
  }
  console.log("Indexes are in place.");
});
