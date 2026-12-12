import { describe, expect, it } from "vitest";
import { readEnv } from "@/lib/env";

describe("readEnv", () => {
  it("returns a valid value", () => {
    expect(
      readEnv("MONGODB_URI", { MONGODB_URI: "mongodb+srv://u:p@c.mongodb.net/db" }),
    ).toBe("mongodb+srv://u:p@c.mongodb.net/db");
  });

  it("trims surrounding whitespace", () => {
    expect(
      readEnv("BETTER_AUTH_URL", { BETTER_AUTH_URL: "  http://localhost:3000 " }),
    ).toBe("http://localhost:3000");
  });

  it("says a missing setting is missing and where to add it", () => {
    expect(() => readEnv("GOOGLE_CLIENT_ID", {})).toThrow(
      /Missing environment variable GOOGLE_CLIENT_ID.*\.env\.local/,
    );
  });

  it("treats an empty string as missing", () => {
    expect(() => readEnv("GOOGLE_CLIENT_ID", { GOOGLE_CLIENT_ID: "  " })).toThrow(
      /Missing/,
    );
  });

  it("rejects a malformed value with a reason", () => {
    expect(() => readEnv("MONGODB_URI", { MONGODB_URI: "postgres://x" })).toThrow(
      /Invalid environment variable MONGODB_URI: must start with mongodb/,
    );
    expect(() =>
      readEnv("BETTER_AUTH_SECRET", { BETTER_AUTH_SECRET: "too-short" }),
    ).toThrow(/at least 32 characters/);
    expect(() => readEnv("RESEND_API_KEY", { RESEND_API_KEY: "abc" })).toThrow(
      /must start with re_/,
    );
  });

  it.each(['mongodb+srv://u:p@c.mongodb.net/"', "mongodb+srv://u:p@c.mongodb.net/ db"])(
    "catches a stray quotation mark or space in the database address",
    (MONGODB_URI) => {
      expect(() => readEnv("MONGODB_URI", { MONGODB_URI })).toThrow(/stray quotation mark or space/);
    },
  );

  it("never puts the secret value in the error message", () => {
    const secret = "short-but-very-secret";
    try {
      readEnv("BETTER_AUTH_SECRET", { BETTER_AUTH_SECRET: secret });
      expect.unreachable();
    } catch (e) {
      expect((e as Error).message).not.toContain(secret);
    }
  });

  it("splits, trims and lowercases ADMIN_EMAILS", () => {
    expect(
      readEnv("ADMIN_EMAILS", { ADMIN_EMAILS: " Admin@Example.com, two@example.com ," }),
    ).toEqual(["admin@example.com", "two@example.com"]);
  });

  it("rejects ADMIN_EMAILS with a bad address", () => {
    expect(() => readEnv("ADMIN_EMAILS", { ADMIN_EMAILS: "ok@example.com, nope" })).toThrow(
      /invalid email/,
    );
  });
});
