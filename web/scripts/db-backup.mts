// Saves the whole database to backups/<date>_<time>.json (Bangladesh time).
// Run with `npm run db:backup`. Only reads from the database.
//
// The file holds people's names and email addresses: keep it private. Sign-in
// sessions and Google tokens are left out (see lib/backup.ts).

import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { isBackedUp, parseBackup, toText, withoutSecrets, type Backup } from "../lib/backup.ts";
import { utcToDhaka } from "../lib/time.ts";
import { withDb } from "./with-db.mts";

const FOLDER = resolve(import.meta.dirname, "../../backups");

await withDb(async (db) => {
  const savedAt = new Date();
  const names = (await db.listCollections({}, { nameOnly: true }).toArray())
    .map((c) => c.name)
    .filter(isBackedUp)
    .sort();

  // A snapshot session reads every collection as it was at one moment, even
  // if someone edits a thread while the backup runs.
  const collections: Backup["collections"] = {};
  await db.client.withSession({ snapshot: true }, async (session) => {
    for (const name of names) {
      const docs = await db.collection(name).find({}, { session }).sort({ _id: 1 }).toArray();
      collections[name] = docs.map((doc) => withoutSecrets(name, doc));
    }
  });

  const backup: Backup = { format: 1, database: db.databaseName, savedAt, collections };
  const { date, time } = utcToDhaka(savedAt);
  const seconds = String(savedAt.getUTCSeconds()).padStart(2, "0");
  const file = join(FOLDER, `${date}_${time.replace(":", "")}${seconds}.json`);

  // Write under a temporary name, read it back and compare. Only a complete,
  // readable backup ever gets its real name.
  const unfinished = `${file}.unfinished`;
  await mkdir(FOLDER, { recursive: true });
  try {
    await writeFile(unfinished, toText(backup));
    const readBack = parseBackup(await readFile(unfinished, "utf8"));
    if (toText(readBack) !== toText(backup)) {
      throw new Error("The saved file doesn't match the database. Please try again.");
    }
    await rename(unfinished, file);
  } catch (error) {
    await rm(unfinished, { force: true });
    throw error;
  }

  for (const name of names) console.log(`  ${name}: ${collections[name].length}`);
  console.log(`Backup saved and checked: ${file}`);
});
