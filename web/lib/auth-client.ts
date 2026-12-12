/**
 * Signing in and out from the browser: three small requests to /api/auth.
 * (Better Auth has a browser package too, but we'd use a fraction of it and
 * every visitor would have to download it.)
 */

const post = (path: string, body: object) =>
  fetch(`/api/auth${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

/** Added to the address when Google sends someone back without signing in. */
export const FAILED_PARAM = "signin";

/** Go to Google, and come back to this page. Throws if that can't even start. */
export async function signInWithGoogle(): Promise<void> {
  const here = window.location.pathname;
  const response = await post("/sign-in/social", {
    provider: "google",
    callbackURL: here,
    errorCallbackURL: `${here}?${FAILED_PARAM}=failed`,
  });
  const { url } = (await response.json()) as { url?: string };
  if (!response.ok || !url) throw new Error("Sign-in couldn't start");
  window.location.href = url;
}

export async function signOut(): Promise<void> {
  const response = await post("/sign-out", {});
  if (!response.ok) throw new Error("Sign-out failed");
}

/** Renews the 30 days when due (at most once a day; the server decides). */
export async function renewSession(): Promise<void> {
  await fetch("/api/auth/get-session");
}
