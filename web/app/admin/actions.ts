"use server";

import { refresh } from "next/cache";
import type { EditResult } from "@/app/[slug]/actions";
import { deleteAnyBoard, dismissReports, getAdmin, takeOverThread, type Admin } from "@/lib/admin";

/*
 * What admins do with reports and boards. Anyone can send these requests, so
 * each one checks again that they come from an admin.
 */

const MESSAGES = {
  "no-thread": "This board isn't here any more.",
  "not-confirmed": "That isn't this board's address.",
};

async function asAdmin(work: (admin: Admin) => Promise<"done" | keyof typeof MESSAGES>): Promise<EditResult> {
  const admin = await getAdmin();
  if (!admin) return { ok: false, message: "Only admins can do this. Are you still signed in?" };
  let outcome: Awaited<ReturnType<typeof work>>;
  try {
    outcome = await work(admin);
  } catch (error) {
    console.error("An admin's change failed:", error);
    return { ok: false, message: "That didn't work. Please try again in a moment." };
  }
  // Also when it failed: what they're looking at is out of date then.
  refresh();
  return outcome === "done" ? { ok: true } : { ok: false, message: MESSAGES[outcome] };
}

export async function dismissReportsAction(reportIds: string[]): Promise<EditResult> {
  return asAdmin(async (admin) => {
    await dismissReports(admin, reportIds);
    return "done";
  });
}

export async function takeOverAction(threadKey: string): Promise<EditResult> {
  return asAdmin((admin) => takeOverThread(admin, threadKey));
}

/** `typedAddress` is what the admin typed to confirm. */
export async function deleteAnyBoardAction(threadKey: string, typedAddress: string): Promise<EditResult> {
  return asAdmin((admin) => deleteAnyBoard(admin, threadKey, typedAddress));
}
