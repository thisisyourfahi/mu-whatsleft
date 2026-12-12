// Puts back what's missing from the database, using a file from db:backup.
//
//   npm run db:restore                  show what's missing; changes nothing
//   npm run db:restore apply            put it back
//   npm run db:restore <file> [apply]   use this file instead of the newest
//
// It never changes or deletes anything that's in the database. It does bring
// back things deleted on purpose since the backup, so read the list first.

import { readdir, readFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { MongoBulkWriteError, type Document } from "mongodb";
import { parseBackup } from "../lib/backup.ts";
import { ensureIndexes } from "../lib/db-schema.ts";
import { formatDue } from "../lib/time.ts";
import { withDb } from "./with-db.mts";

const FOLDER = resolve(import.meta.dirname, "../../backups");
const args = process.argv.slice(2);
const apply = args.includes("apply");
const chosen = args.find((arg) => arg !== "apply");

async function newestFile(): Promise<string> {
  const files = await readdir(FOLDER).catch(() => []);
  const newest = files.filter((f) => f.endsWith(".json")).sort().at(-1);
  if (!newest) throw new Error(`No backups found in ${FOLDER}.`);
  return newest;
}

/** Something a person can recognise, for the list. */
const label = (doc: Document) => {
  const address = doc.slug ?? doc.archiveSlug;
  return address ? `/${address}` : String(doc._id);
};

await withDb(async (db) => {
  const file = resolve(FOLDER, chosen ?? (await newestFile()));
  const backup = parseBackup(await readFile(file, "utf8"));
  console.log(`Backup: ${basename(file)}, saved ${formatDue(backup.savedAt)} from "${backup.database}"`);
  if (apply) await ensureIndexes(db);

  let missingTotal = 0;
  let failedTotal = 0;
  for (const [name, docs] of Object.entries(backup.collections)) {
    const collection = db.collection(name);
    const present = new Set(
      (await collection.find({}, { projection: { _id: 1 } }).toArray()).map((d) => String(d._id)),
    );
    const missing = docs.filter((doc) => !present.has(String(doc._id)));
    missingTotal += missing.length;
    console.log(`  ${name}: ${docs.length} in the backup, ${missing.length} missing from the database`);
    for (const doc of missing.slice(0, 20)) console.log(`    ${label(doc)}`);
    if (missing.length > 20) console.log(`    and ${missing.length - 20} more`);
    if (!apply || missing.length === 0) continue;

    try {
      await collection.insertMany(missing, { ordered: false });
    } catch (error) {
      // e.g. someone has since made a new thread at the same address
      if (!(error instanceof MongoBulkWriteError) || error.code !== 11000) throw error;
      const refused = [error.writeErrors].flat();
      failedTotal += refused.length;
      for (const e of refused) {
        console.log(`    NOT restored, its place is taken: ${label(missing[e.index])}`);
      }
    }
  }

  if (missingTotal === 0) console.log("Nothing is missing.");
  else if (apply) console.log(`Put back ${missingTotal - failedTotal} of ${missingTotal}.`);
  else console.log("Nothing was changed. To put these back: npm run db:restore apply");
});
