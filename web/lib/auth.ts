import "server-only";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { getSessionCookie } from "better-auth/cookies";
import type { MongoClient } from "mongodb";
import { io } from "next/cache";
import { headers } from "next/headers";
import { cache } from "react";
import { authOptions } from "./auth-options";
import { getDb, getMongoClient } from "./db";
import { env } from "./env";

const createAuth = (client: MongoClient) =>
  betterAuth(
    authOptions({
      baseURL: env("BETTER_AUTH_URL"),
      secret: env("BETTER_AUTH_SECRET"),
      google: {
        clientId: env("GOOGLE_CLIENT_ID"),
        clientSecret: env("GOOGLE_CLIENT_SECRET"),
      },
      database: mongodbAdapter(getDb(), { client }),
    }),
  );

let current: { client: MongoClient; auth: ReturnType<typeof createAuth> } | undefined;

/**
 * Created on first use, so pages that need no sign-in work without its
 * settings. Created again if the database connection was replaced (lib/db.ts).
 */
export function getAuth() {
  const client = getMongoClient();
  if (current?.client !== client) current = { client, auth: createAuth(client) };
  return current.auth;
}

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  /** Google has checked that the address is theirs. See lib/permissions.ts. */
  emailVerified: boolean;
};

/**
 * Who is making this request, or null when signed out.
 *
 * Costs signed-out visitors nothing: without a sign-in cookie there's no
 * database lookup. If the lookup fails, the person is treated as signed out,
 * because a problem with sign-in must never stop anyone from seeing a board.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const requestHeaders = await headers();
  if (!getSessionCookie(requestHeaders)) return null;
  await io(); // reads the clock and the database: see lib/threads.ts
  try {
    const session = await getAuth().api.getSession({
      headers: requestHeaders,
      // A page can't update cookies, so it doesn't renew the session either;
      // AccountLink does that with a request of its own.
      query: { disableRefresh: true },
    });
    if (!session) return null;
    const { id, name, email, emailVerified } = session.user;
    return { id, name, email, emailVerified };
  } catch (error) {
    console.error("Couldn't check who is signed in:", error);
    return null;
  }
});
