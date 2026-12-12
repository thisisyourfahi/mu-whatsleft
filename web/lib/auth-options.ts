import type { BetterAuthOptions } from "better-auth";

const DAY = 24 * 60 * 60; // seconds

type Settings = Pick<BetterAuthOptions, "baseURL" | "secret" | "database"> & {
  google: { clientId: string; clientSecret: string };
};

/**
 * How sign-in works. Separate from lib/auth.ts, which adds the real database
 * and secrets, so tests can run the same rules against an in-memory database.
 *
 * Privacy: Better Auth stores more than we need by default. We keep a person's
 * name, email and Google account ID, and drop the rest before it's saved:
 * profile picture, Google's tokens (we never contact Google again), and the IP
 * address and browser of each sign-in.
 */
export function authOptions({ baseURL, secret, database, google }: Settings) {
  return {
    baseURL,
    secret,
    database,
    socialProviders: { google },
    session: {
      expiresIn: 30 * DAY,
      updateAge: DAY, // visiting renews the 30 days, at most once a day
    },
    // Signing in again would otherwise save fresh tokens.
    account: { updateAccountOnSignIn: false },
    databaseHooks: {
      user: {
        create: { before: async (user) => ({ data: { ...user, image: null } }) },
      },
      account: {
        create: {
          before: async (account) => ({
            data: {
              ...account,
              accessToken: null,
              refreshToken: null,
              idToken: null,
              accessTokenExpiresAt: null,
              refreshTokenExpiresAt: null,
            },
          }),
        },
      },
      session: {
        create: {
          before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }),
        },
      },
    },
    // Only our own site may start a sign-in, and people are only ever sent back
    // to it. That's the default, except that Better Auth skips it when it
    // notices a test run; saying it here lets the tests check it for real.
    advanced: { disableOriginCheck: false, disableCSRFCheck: false },
    telemetry: { enabled: false },
  } satisfies BetterAuthOptions;
}
