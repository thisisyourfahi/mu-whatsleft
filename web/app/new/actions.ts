"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createThread } from "@/lib/create-thread";
import {
  checkNewThread,
  MAX_THREADS_PER_PERSON,
  readFields,
  type FieldErrors,
} from "@/lib/new-thread";

export type CreateState = {
  errors?: FieldErrors;
  /** Something about the form as a whole. */
  message?: string;
  /** The address that's already in use. */
  taken?: string;
};

/**
 * "Create": checks everything again, because anyone can send this request
 * without using our form. Goes to the new board when it worked.
 */
export async function createThreadAction(
  _previous: CreateState,
  form: FormData,
): Promise<CreateState> {
  const user = await getCurrentUser();
  if (!user) return { message: "You're signed out. Sign in to create a thread." };

  const checked = checkNewThread(readFields((name) => form.get(name)));
  if (!checked.ok) return { errors: checked.errors };

  let result: Awaited<ReturnType<typeof createThread>>;
  try {
    result = await createThread({ ownerId: user.id, slug: checked.slug, title: checked.title });
  } catch (error) {
    console.error("Couldn't create a thread:", error);
    return { message: "That didn't work. Please try again in a moment." };
  }

  if (result === "taken") return { taken: checked.slug };
  if (result === "too-many") {
    return {
      message: `You already have ${MAX_THREADS_PER_PERSON} threads, which is the most one person can have. Archive or delete one first.`,
    };
  }
  redirect(`/${checked.slug}`);
}
