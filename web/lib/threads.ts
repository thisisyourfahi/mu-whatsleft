import "server-only";
import { ObjectId } from "mongodb";
import { io } from "next/cache";
import type { CurrentUser } from "./auth";
import { visibleTasks } from "./board";
import { getDb } from "./db";
import { can, roleFor, verifiedEmail } from "./permissions";
import { threadTitle } from "./slug";
import type { Task } from "./task";
import { isExpired, isPastDue } from "./time";

/*
 * Loading threads for visitors.
 *
 * Privacy rule: everything exported here returns only what any visitor may
 * see (people's first names come from lib/made-by.ts). Owner, editors' emails and who added a task stay in this file: they're
 * left out of the query, and the result is built field by field, so a field
 * added to the database later can't leak onto a page by accident.
 *
 * Each loader starts with `await io()`: it tells Next.js this runs on every
 * request. The MongoDB driver reads the clock, which Next.js otherwise refuses
 * while it prepares the static part of a page.
 */

/* ───────────── As stored ───────────── */

export type TaskDoc = Task & { createdBy: string; createdAt: Date; updatedAt: Date };

export type ThreadDoc = {
  _id: ObjectId;
  slug: string;
  title?: string;
  ownerId: string;
  editorEmails: string[];
  tasks: TaskDoc[];
  /** +1 on every change; open boards poll it (T3.4). */
  version: number;
  /** How often it was opened (lib/views.ts); missing until the first time. */
  views?: number;
  createdAt: Date;
  updatedAt: Date;
};

/** An archive keeps its thread's _id, so visitors' ticks still match. */
export type ArchiveDoc = Omit<ThreadDoc, "slug" | "version" | "createdAt" | "updatedAt"> & {
  archiveSlug: string;
  originalSlug: string;
  archivedAt: Date;
};

/** A thread's key from a request → its _id, or null if it can't be one. */
export const toThreadId = (key: unknown): ObjectId | null =>
  typeof key === "string" && /^[0-9a-f]{24}$/.test(key) ? new ObjectId(key) : null;

/* ───────────── As shown to visitors ───────────── */

export type PublicThread = {
  /** Stable ID for this thread's ticks; survives renaming and archiving. */
  key: string;
  slug: string;
  title?: string;
  version: number;
  views: number;
  /** Nobody has added a task yet (as opposed to all of them being over). */
  isNew: boolean;
  tasks: Task[];
};

export type PublicArchive = {
  key: string;
  archiveSlug: string;
  originalSlug: string;
  title?: string;
  archivedAt: Date;
  views: number;
  tasks: Task[];
};

const PRIVATE_FIELDS = { ownerId: 0, editorEmails: 0, "tasks.createdBy": 0 } as const;

type Stored<T> = Omit<T, "ownerId" | "editorEmails">;

// `?? undefined`: MongoDB stores a missing optional value as null.
const toPublicTask = (t: Task): Task => ({
  id: t.id,
  title: t.title,
  dueAt: t.dueAt,
  course: t.course ?? undefined,
  type: t.type ?? undefined,
  description: t.description ?? undefined,
  look: { colSpan: t.look.colSpan, rowSpan: t.look.rowSpan, tilt: t.look.tilt },
});

/**
 * One thread for its board, or null if there's none at this address. Tasks
 * are in deadline order, without those more than 24 h past due. `slug` must
 * already be lowercase.
 */
export async function getThreadBySlug(slug: string): Promise<PublicThread | null> {
  await io();
  const doc = await getDb()
    .collection<ThreadDoc>("threads")
    .findOne<Stored<ThreadDoc>>({ slug }, { projection: PRIVATE_FIELDS });
  if (!doc) return null;
  return {
    key: doc._id.toHexString(),
    slug: doc.slug,
    title: doc.title ?? undefined,
    version: doc.version,
    views: doc.views ?? 0,
    isNew: doc.tasks.length === 0,
    tasks: visibleTasks(doc.tasks, new Date()).map(toPublicTask),
  };
}

/**
 * The tasks a board no longer shows, for its editors, or null if this person
 * may not edit it. So this also answers whether to offer editing at all.
 */
export async function getPastTasks(threadKey: string, person: CurrentUser): Promise<Task[] | null> {
  await io();
  const _id = toThreadId(threadKey);
  const doc = _id && (await getDb().collection<ThreadDoc>("threads").findOne({ _id }));
  if (!doc || !can(roleFor(doc, person), "editTasks")) return null;
  const now = new Date();
  return doc.tasks.filter((t) => isExpired(t.dueAt, now)).map(toPublicTask);
}

/**
 * Which thread is at this address and how often it has changed, or null if
 * there's none. Open boards ask this every few seconds (T3.4), so it fetches
 * as little as possible.
 */
export async function getThreadVersion(
  slug: string,
): Promise<Pick<PublicThread, "key" | "version"> | null> {
  await io();
  const doc = await getDb()
    .collection<ThreadDoc>("threads")
    .findOne<Pick<ThreadDoc, "_id" | "version">>({ slug }, { projection: { version: 1 } });
  return doc && { key: doc._id.toHexString(), version: doc.version };
}

/**
 * One archived board, or null. Keeps every task, however old: it's the record
 * of a finished semester, so hiding past tasks would leave it empty.
 */
export async function getArchive(archiveSlug: string): Promise<PublicArchive | null> {
  await io();
  const doc = await getDb()
    .collection<ArchiveDoc>("archives")
    .findOne<Stored<ArchiveDoc>>({ archiveSlug }, { projection: PRIVATE_FIELDS });
  if (!doc) return null;
  return {
    key: doc._id.toHexString(),
    archiveSlug: doc.archiveSlug,
    originalSlug: doc.originalSlug,
    title: doc.title ?? undefined,
    archivedAt: doc.archivedAt,
    views: doc.views ?? 0,
    tasks: visibleTasks(doc.tasks, null).map(toPublicTask),
  };
}

export type ThreadSummary = {
  href: string;
  title: string;
  /** Created by this person, as opposed to being one of its editors. */
  isCreator: boolean;
  /** Tasks whose deadline is still ahead. */
  open: number;
};

/**
 * The threads a person created or edits, newest first, for "Your boards" on
 * the homepage. Only ever call this for the signed-in person themselves.
 */
export async function getThreadsOf(person: {
  id: string;
  email: string;
  emailVerified: boolean;
}): Promise<{ active: ThreadSummary[]; archived: ThreadSummary[] }> {
  await io();
  const db = getDb();
  const email = verifiedEmail(person);
  const theirs = {
    $or: [{ ownerId: person.id }, ...(email ? [{ editorEmails: email }] : [])],
  };
  const projection = { slug: 1, archiveSlug: 1, originalSlug: 1, title: 1, ownerId: 1, "tasks.dueAt": 1 };
  const [threads, archives] = await Promise.all([
    db.collection<ThreadDoc>("threads").find(theirs, { projection }).sort({ createdAt: -1 }).toArray(),
    db.collection<ArchiveDoc>("archives").find(theirs, { projection }).sort({ archivedAt: -1 }).toArray(),
  ]);

  const now = new Date();
  const summary = (doc: Pick<ThreadDoc, "title" | "ownerId" | "tasks">, slug: string, href: string) => ({
    href,
    title: threadTitle({ title: doc.title ?? undefined, slug }),
    isCreator: doc.ownerId === person.id,
    open: doc.tasks.filter((t) => !isPastDue(t.dueAt, now)).length,
  });
  return {
    active: threads.map((t) => summary(t, t.slug, `/${t.slug}`)),
    archived: archives.map((a) => summary(a, a.originalSlug, `/archive/${a.archiveSlug}`)),
  };
}

/** The newest archive of the thread that used to live at `originalSlug`, or null. */
export async function latestArchiveFor(
  originalSlug: string,
): Promise<Pick<PublicArchive, "archiveSlug" | "title" | "archivedAt"> | null> {
  await io();
  const doc = await getDb()
    .collection<ArchiveDoc>("archives")
    .findOne<Pick<ArchiveDoc, "archiveSlug" | "title" | "archivedAt">>(
      { originalSlug },
      { projection: { _id: 0, archiveSlug: 1, title: 1, archivedAt: 1 }, sort: { archivedAt: -1 } },
    );
  if (!doc) return null;
  return {
    archiveSlug: doc.archiveSlug,
    title: doc.title ?? undefined,
    archivedAt: doc.archivedAt,
  };
}
