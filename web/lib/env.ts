import "server-only";
import { z } from "zod";

/**
 * Secret settings, read from web/.env.local (see web/.env.example).
 *
 * Checked lazily, one setting at a time: a value is validated the first time
 * code asks for it, not at startup. So parts of the site that don't need a
 * setting yet (e.g. the demo board before the database exists) still run.
 */
const schema = z.object({
  MONGODB_URI: z
    .string()
    .regex(/^mongodb(\+srv)?:\/\//, "must start with mongodb:// or mongodb+srv://")
    // e.g. a line ending in "" instead of ": Next.js keeps the extra one
    .regex(/^[^\s"]+$/, "contains a stray quotation mark or space"),
  BETTER_AUTH_SECRET: z.string().min(32, "must be at least 32 characters"),
  BETTER_AUTH_URL: z.url("must be a full URL like http://localhost:3000"),
  GOOGLE_CLIENT_ID: z.string().min(1, "is empty"),
  GOOGLE_CLIENT_SECRET: z.string().min(1, "is empty"),
  RESEND_API_KEY: z.string().startsWith("re_", "must start with re_"),
  REPORT_FROM_EMAIL: z.string().min(1, "is empty"),
  ADMIN_EMAILS: z
    .string()
    .transform((s) =>
      s
        .split(",")
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean),
    )
    .pipe(
      z
        .array(z.email("contains an invalid email"))
        .min(1, "needs at least one email"),
    ),
});

export type Env = z.output<typeof schema>;
export type EnvKey = keyof Env;

/** Validate one setting from `source`. Throws a readable error; never echoes the value. */
export function readEnv<K extends EnvKey>(
  key: K,
  source: Record<string, string | undefined>,
): Env[K] {
  const raw = source[key];
  if (raw === undefined || raw.trim() === "") {
    throw new Error(
      `Missing environment variable ${key}. Add it to web/.env.local (see web/.env.example).`,
    );
  }
  const result = schema.shape[key].safeParse(raw.trim());
  if (!result.success) {
    const reason = result.error.issues[0]?.message ?? "is invalid";
    throw new Error(
      `Invalid environment variable ${key}: ${reason}. Fix it in web/.env.local.`,
    );
  }
  return result.data as Env[K];
}

const cache = new Map<EnvKey, unknown>();

/** Get a validated setting, e.g. `env("MONGODB_URI")`. */
export function env<K extends EnvKey>(key: K): Env[K] {
  if (!cache.has(key)) cache.set(key, readEnv(key, process.env));
  return cache.get(key) as Env[K];
}
