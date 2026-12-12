import "server-only";
import { createHmac } from "node:crypto";
import type { ObjectId } from "mongodb";
import type { CurrentUser } from "./auth";
import { getDb } from "./db";
import { env } from "./env";
import { undoCount, withinLimit } from "./limits";
import { can, roleFor } from "./permissions";
import { toThreadId, type ArchiveDoc, type ThreadDoc } from "./threads";

/*
 * Reporting a board. Anyone may, signed in or not.
 *
 * Privacy: a signed-in person's report says whose it is, and the panel tells
 * them so. A signed-out person is only counted, by a scrambled form of their
 * IP address that's deleted within about an hour. It's never saved with the
 * report, so nothing connects the two.
 */

export type ReportDoc = {
  /** The thread's _id, which archiving keeps. */
  threadId: ObjectId;
  /** Where the board was when it was reported, e.g. "/cse-60-a-3.3". */
  path: string;
  reason: string;
  /** Null when they were signed out. */
  reporterId: string | null;
  status: "open" | "dismissed" | "actioned";
  createdAt: Date;
  /** Set once an admin has dealt with it: when it's deleted (lib/admin.ts). */
  expiresAt?: Date;
};

export type ReportOutcome = "done" | "duplicate" | "too-many" | "not-allowed" | "no-thread";

export const REPORTS_PER_HOUR = 3;
const HOUR_MS = 60 * 60 * 1000;

type Reporter = {
  person: CurrentUser | null;
  /** Their address, for counting people who are signed out. */
  ip: string | null;
  /** Whether the panel told them that their account goes with the report. */
  named: boolean;
};

export async function reportThread(
  { person, ip, named }: Reporter,
  threadKey: unknown,
  reason: string,
): Promise<ReportOutcome> {
  const threadId = toThreadId(threadKey);
  if (!threadId) return "no-thread";
  const board = await findBoard(threadId);
  if (!board) return "no-thread";
  if (!can(roleFor(board, person), "reportThread")) return "not-allowed";

  const who = person ? `user:${person.id}` : `ip:${scramble(ip)}`;
  const sameBoard = `report:${who}:${threadKey}`;
  if (!(await withinLimit(sameBoard, 1, HOUR_MS))) return "duplicate";
  try {
    if (!(await withinLimit(`report:${who}`, REPORTS_PER_HOUR, HOUR_MS))) {
      await undoCount(sameBoard, HOUR_MS);
      return "too-many";
    }
    await getDb().collection<ReportDoc>("reports").insertOne({
      threadId,
      path: board.path,
      reason,
      reporterId: person && named ? person.id : null,
      status: "open",
      createdAt: new Date(),
    });
  } catch (error) {
    // Or their next try would count as a repeat of a report we never saved.
    await undoCount(sameBoard, HOUR_MS).catch(() => {});
    throw error;
  }
  return "done";
}

async function findBoard(_id: ObjectId) {
  const projection = { slug: 1, archiveSlug: 1, ownerId: 1, editorEmails: 1 };
  const db = getDb();
  const thread = await db.collection<ThreadDoc>("threads").findOne({ _id }, { projection });
  if (thread) return { ...thread, path: `/${thread.slug}` };
  const archive = await db.collection<ArchiveDoc>("archives").findOne({ _id }, { projection });
  return archive && { ...archive, path: `/archive/${archive.archiveSlug}` };
}

/**
 * Can't be turned back into the address without our secret. (A plain hash
 * could: there are few enough addresses to try them all.)
 */
const scramble = (ip: string | null) =>
  createHmac("sha256", env("BETTER_AUTH_SECRET"))
    .update(`report:${ip ? household(ip) : "unknown"}`)
    .digest("base64url")
    .slice(0, 22);

/**
 * One connection's address. An IPv6 device changes the second half of its
 * address whenever it likes, so only the first half counts.
 */
export function household(ip: string): string {
  if (!ip.includes(":")) return ip;
  const v4 = /:(\d+\.\d+\.\d+\.\d+)$/.exec(ip)?.[1];
  if (v4) return v4;
  const [start, end] = ip.toLowerCase().split("::");
  const groups = start ? start.split(":") : [];
  const after = end ? end.split(":") : [];
  while (end !== undefined && groups.length + after.length < 8) groups.push("0");
  return [...groups, ...after]
    .slice(0, 4)
    .map((g) => g.replace(/^0+(?=.)/, ""))
    .join(":");
}
