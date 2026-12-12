import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authOptions } from "@/lib/auth-options";

// Runs a complete Google sign-in against an in-memory database, with Google
// itself replaced by a stand-in. This is what checks that we really don't
// store the things we promise not to.

const ORIGIN = "http://localhost:3000";
const CLIENT_ID = "test-client-id";
const DAY = 24 * 60 * 60 * 1000;

type Row = Record<string, unknown>;
let db: Record<"user" | "account" | "session" | "verification", Row[]>;
let auth: ReturnType<typeof create>;

const create = () =>
  betterAuth(
    authOptions({
      baseURL: ORIGIN,
      secret: "a-test-secret-that-is-32-characters-long",
      google: { clientId: CLIENT_ID, clientSecret: "test-client-secret" },
      database: memoryAdapter(db),
    }),
  );

const base64url = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** What Google would send back for this person. */
const googleSays = (person: object, nonce: string | null) =>
  Response.json({
    access_token: "SECRET-ACCESS-TOKEN",
    refresh_token: "SECRET-REFRESH-TOKEN",
    expires_in: 3600,
    token_type: "Bearer",
    scope: "openid email profile",
    id_token: [
      base64url({ alg: "RS256", kid: "test" }),
      base64url({
        iss: "https://accounts.google.com",
        aud: CLIENT_ID,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
        ...(nonce ? { nonce } : {}),
        ...person,
      }),
      "SECRET-SIGNATURE",
    ].join("."),
  });

const RAHIM = {
  sub: "google-id-1",
  name: "Rahim Uddin",
  email: "rahim@example.com",
  email_verified: true,
  picture: "https://example.com/SECRET-PICTURE.jpg",
};

const headers = (cookie = "") => ({
  "Content-Type": "application/json",
  Origin: ORIGIN,
  Cookie: cookie,
  "User-Agent": "SECRET-BROWSER",
  "X-Forwarded-For": "203.0.113.7",
});

const cookiesFrom = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");

async function startSignIn(callbackURL = "/cse-60-a-3.3") {
  const response = await auth.handler(
    new Request(`${ORIGIN}/api/auth/sign-in/social`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        provider: "google",
        callbackURL,
        errorCallbackURL: `${callbackURL}?signin=failed`,
      }),
    }),
  );
  return { response, cookie: cookiesFrom(response) };
}

async function signIn(person: object = RAHIM) {
  const { response, cookie } = await startSignIn();
  const google = new URL(((await response.json()) as { url: string }).url);
  vi.stubGlobal("fetch", async () => googleSays(person, google.searchParams.get("nonce")));
  const back = await auth.handler(
    new Request(
      `${ORIGIN}/api/auth/callback/google?code=test-code&state=${google.searchParams.get("state")}`,
      { headers: headers(cookie) },
    ),
  );
  return { google, back, cookie: cookiesFrom(back) };
}

const whoIs = (cookie: string) => auth.api.getSession({ headers: new Headers({ cookie }) });

beforeEach(() => {
  db = { user: [], account: [], session: [], verification: [] };
  auth = create();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("signing in with Google", () => {
  it("asks Google only for basic profile information", async () => {
    const { google } = await signIn();
    expect(google.origin).toBe("https://accounts.google.com");
    expect(google.searchParams.get("scope")?.split(" ").sort()).toEqual(["email", "openid", "profile"]);
    expect(google.searchParams.get("redirect_uri")).toBe(`${ORIGIN}/api/auth/callback/google`);
  });

  it("returns to the same board, signed in", async () => {
    const { back, cookie } = await signIn();
    expect(back.status).toBe(302);
    expect(back.headers.get("location")).toMatch(/\/cse-60-a-3\.3$/);
    expect((await whoIs(cookie))?.user).toMatchObject({ name: RAHIM.name, email: RAHIM.email });
  });

  it("stores the name, email and Google ID, and nothing we promised not to keep", async () => {
    await signIn();
    expect(db.user).toHaveLength(1);
    expect(db.user[0]).toMatchObject({ name: RAHIM.name, email: RAHIM.email });
    expect(db.account[0]).toMatchObject({ providerId: "google", accountId: "google-id-1" });
    expect(JSON.stringify(db)).not.toMatch(/SECRET|203\.0\.113\.7/);
  });

  it("remembers whether Google has verified the address (lib/permissions.ts relies on it)", async () => {
    const { cookie } = await signIn();
    expect((await whoIs(cookie))?.user.emailVerified).toBe(true);
    const karim = { ...RAHIM, sub: "google-id-2", email: "karim@example.com", email_verified: false };
    const unverified = await signIn(karim);
    expect((await whoIs(unverified.cookie))?.user.emailVerified).toBe(false);
  });

  it("still keeps nothing extra when someone signs in again", async () => {
    await signIn();
    await signIn();
    expect([db.user.length, db.account.length, db.session.length]).toEqual([1, 1, 2]);
    expect(JSON.stringify(db)).not.toMatch(/SECRET|203\.0\.113\.7/);
  });

  it("stays signed in for 30 days", async () => {
    await signIn();
    const left = (db.session[0].expiresAt as Date).getTime() - Date.now();
    expect(Math.round(left / DAY)).toBe(30);
  });

  it("signs out", async () => {
    const { cookie } = await signIn();
    await auth.handler(
      new Request(`${ORIGIN}/api/auth/sign-out`, { method: "POST", headers: headers(cookie), body: "{}" }),
    );
    expect(db.session).toHaveLength(0);
    expect(await whoIs(cookie)).toBeNull();
  });
});

describe("when something isn't right", () => {
  it("returns to the board with a reason when someone cancels at Google", async () => {
    const { response, cookie } = await startSignIn();
    const state = new URL(((await response.json()) as { url: string }).url).searchParams.get("state");
    const back = await auth.handler(
      new Request(`${ORIGIN}/api/auth/callback/google?error=access_denied&state=${state}`, {
        headers: headers(cookie),
      }),
    );
    const location = new URL(back.headers.get("location")!, ORIGIN);
    expect(location.pathname).toBe("/cse-60-a-3.3");
    expect(location.searchParams.get("signin")).toBe("failed");
    expect(location.searchParams.get("error")).toBe("access_denied");
    expect(db.user).toHaveLength(0);
  });

  it("refuses to send people to another website after signing in", async () => {
    const { response } = await startSignIn("https://evil.example/steal");
    expect(response.status).toBe(403);
  });

  it("refuses a sign-out sent from another website", async () => {
    const { cookie } = await signIn();
    const response = await auth.handler(
      new Request(`${ORIGIN}/api/auth/sign-out`, {
        method: "POST",
        headers: { ...headers(cookie), Origin: "https://evil.example" },
        body: "{}",
      }),
    );
    expect(response.status).toBe(403);
    expect(db.session).toHaveLength(1);
  });

  it("refuses a reply from Google that nobody asked for", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {}); // it logs this, rightly
    vi.stubGlobal("fetch", async () => googleSays(RAHIM, null));
    await auth.handler(
      new Request(`${ORIGIN}/api/auth/callback/google?code=stolen&state=made-up`, { headers: headers() }),
    );
    expect(db.user).toHaveLength(0);
    expect(db.session).toHaveLength(0);
  });

  it("has no password sign-up", async () => {
    const response = await auth.handler(
      new Request(`${ORIGIN}/api/auth/sign-up/email`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ name: "x", email: "x@example.com", password: "long-enough-password" }),
      }),
    );
    expect(response.ok).toBe(false);
    expect(db.user).toHaveLength(0);
  });
});
