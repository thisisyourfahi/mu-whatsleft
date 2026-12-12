import "server-only";
import { ObjectId } from "mongodb";
import { io } from "next/cache";
import { getCurrentUser, type CurrentUser } from "./auth";
import { getDb } from "./db";
import { can, roleFor } from "./permissions";
import type { ReportDoc } from "./report-thread";
import type { TicksDoc } from "./save-ticks";
import { isAddressOf } from "./settings-fields";
import { addressIn, threadTitle } from "./slug";
import { allOrNothing } from "./thread-settings";
import { toThreadId, type ArchiveDoc, type ThreadDoc } from "./threads";

/*
 * What admins do at /admin: go through reports, and delete or take over any
 * board. Only they may see what's loaded here, so everything takes an `Admin`,
 * which only getAdmin hands out.
 */

export type Admin = CurrentUser & { readonly isAdmin: true };

/** The admin making this request, or null for everyone else. */
export async function getAdmin(): Promise<Admin | null> {
  const person = await getCurrentUser();
  return person && can(roleFor(null, person), "useAdminPage") ? { ...person, isAdmin: true } : null;
}

export type BoardReport = {
  id: string;
  reason: string;
  sentAt: Date;
  from: { name: string; email: string } | "signed-out" | "deleted-account";
};

export type AdminBoard = {
  key: string;
  /** "gone": deleted since it was reported. */
  kind: "thread" | "archive" | "gone";
  title: string;
  /** Where it is now, or where it was. */
  path: string;
  /** What to type to delete it. */
  address: string;
  tasks: number;
  /** This admin already made it or took it over. */
  isYours: boolean;
  reports: BoardReport[];
};

const threads = () => getDb().collection<ThreadDoc>("threads");
const archives = () => getDb().collection<ArchiveDoc>("archives");
const reports = () => getDb().collection<ReportDoc>("reports");

export const MAX_REPORTS_SHOWN = 200;

/** Boards with reports nobody has dealt with, the latest report first. */
export async function getReportedBoards(admin: Admin): Promise<AdminBoard[]> {
  await io(); // see lib/threads.ts
  const open = await reports()
    .find({ status: "open" })
    .sort({ createdAt: -1 })
    .limit(MAX_REPORTS_SHOWN)
    .toArray();
  // In the order of each board's latest report.
  const ids = [...new Map(open.map((r) => [r.threadId.toHexString(), r.threadId])).values()];
  return describeBoards(admin, ids, open);
}

/** Any board or archive by its address (a pasted link works too), or null. */
export async function findAnyBoard(admin: Admin, typed: string): Promise<AdminBoard | null> {
  const address = addressIn(typed);
  if (!address) return null;
  await io();
  const projection = { _id: 1 };
  const found =
    (await threads().findOne({ slug: address }, { projection })) ??
    (await archives().findOne({ archiveSlug: address }, { projection }));
  if (!found) return null;
  const open = await reports()
    .find({ status: "open", threadId: found._id })
    .sort({ createdAt: -1 })
    .limit(MAX_REPORTS_SHOWN)
    .toArray();
  return (await describeBoards(admin, [found._id], open))[0];
}

async function describeBoards(
  admin: Admin,
  ids: ObjectId[],
  open: (ReportDoc & { _id: ObjectId })[],
): Promise<AdminBoard[]> {
  if (ids.length === 0) return [];
  const projection = { slug: 1, archiveSlug: 1, originalSlug: 1, title: 1, ownerId: 1, "tasks.id": 1 };
  const reporterIds = open.flatMap((r) => toThreadId(r.reporterId) ?? []);
  const [live, archived, people] = await Promise.all([
    threads().find({ _id: { $in: ids } }, { projection }).toArray(),
    archives().find({ _id: { $in: ids } }, { projection }).toArray(),
    getDb()
      .collection<{ name: string; email: string }>("user")
      .find({ _id: { $in: reporterIds } }, { projection: { name: 1, email: 1 } })
      .toArray(),
  ]);

  const toReport = (r: (typeof open)[number]): BoardReport => {
    const person = people.find((p) => p._id.toHexString() === r.reporterId);
    return {
      id: r._id.toHexString(),
      reason: r.reason,
      sentAt: r.createdAt,
      from: !r.reporterId
        ? "signed-out"
        : person
          ? { name: person.name, email: person.email }
          : "deleted-account",
    };
  };

  return ids.map((id) => {
    const about = open.filter((r) => r.threadId.equals(id));
    const common = { key: id.toHexString(), reports: about.map(toReport) };
    const thread = live.find((t) => t._id.equals(id));
    const archive = archived.find((a) => a._id.equals(id));
    const board = thread ?? archive;
    if (!board) {
      const path = about[0]?.path ?? "";
      return { ...common, kind: "gone", title: path, path, address: "", tasks: 0, isYours: false };
    }
    const address = thread?.slug ?? archive!.archiveSlug;
    return {
      ...common,
      kind: thread ? "thread" : "archive",
      title: threadTitle({ title: board.title ?? undefined, slug: thread?.slug ?? archive!.originalSlug }),
      path: thread ? `/${address}` : `/archive/${address}`,
      address,
      tasks: board.tasks.length,
      isYours: board.ownerId === admin.id,
    };
  });
}

/* ───────────── Acting on a board ───────────── */

/** Reports that were dealt with are deleted after this (the index in lib/db-schema.ts). */
export const KEEP_REPORTS_DAYS = 90;

const closed = (status: "dismissed" | "actioned") => ({
  $set: { status, expiresAt: new Date(Date.now() + KEEP_REPORTS_DAYS * 24 * 60 * 60 * 1000) },
});

/**
 * Nothing's wrong with the board. Only closes the reports the admin saw: one
 * that arrived since could be about something else.
 */
export async function dismissReports(_admin: Admin, reportIds: unknown): Promise<void> {
  const ids = Array.isArray(reportIds) ? reportIds.slice(0, MAX_REPORTS_SHOWN).flatMap((id) => toThreadId(id) ?? []) : [];
  await reports().updateMany({ _id: { $in: ids }, status: "open" }, closed("dismissed"));
}

/** Delete a board or archive and everyone's ticks for it, for good. */
export async function deleteAnyBoard(
  _admin: Admin,
  threadKey: unknown,
  typedAddress: unknown,
): Promise<"done" | "no-thread" | "not-confirmed"> {
  const _id = toThreadId(threadKey);
  if (!_id) return "no-thread";
  const thread = await threads().findOne({ _id }, { projection: { slug: 1 } });
  const archive = thread ? null : await archives().findOne({ _id }, { projection: { archiveSlug: 1 } });
  const address = thread?.slug ?? archive?.archiveSlug;
  if (!address) return "no-thread";
  if (!isAddressOf(address, typedAddress)) return "not-confirmed";
  await allOrNothing(async (session) => {
    // Both, in case it was archived a moment ago.
    await threads().deleteOne({ _id }, { session });
    await archives().deleteOne({ _id }, { session });
    await getDb()
      .collection<TicksDoc>("ticks")
      .deleteMany({ threadKey: _id.toHexString() }, { session });
    await reports().updateMany({ threadId: _id, status: "open" }, closed("actioned"), { session });
  });
  return "done";
}

/**
 * Make the admin a board's creator. The old creator and all editors lose it;
 * its tasks stay. Archives can't be changed by anyone, so there's nothing to
 * take over.
 */
export async function takeOverThread(admin: Admin, threadKey: unknown): Promise<"done" | "no-thread"> {
  const _id = toThreadId(threadKey);
  if (!_id) return "no-thread";
  return allOrNothing(async (session) => {
    const { matchedCount } = await threads().updateOne(
      { _id },
      { $set: { ownerId: admin.id, editorEmails: [], updatedAt: new Date() }, $inc: { version: 1 } },
      { session },
    );
    if (!matchedCount) return "no-thread";
    await reports().updateMany({ threadId: _id, status: "open" }, closed("actioned"), { session });
    return "done";
  });
}
