"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { FAILED_PARAM, renewSession, signInWithGoogle, signOut } from "@/lib/auth-client";

const LINK = "cursor-pointer font-bold underline underline-offset-4 disabled:cursor-default disabled:opacity-60";

/**
 * "sign in", or "signed in as Rahim · sign out". `name` is null when signed
 * out. (T4.5 changes the wording to "sign in to sync ticks", once it does.)
 */
export function AccountLink({ name }: { name: string | null }) {
  const router = useRouter();
  const params = useSearchParams();
  const failed = params.has(FAILED_PARAM);
  const [message, setMessage] = useState(() =>
    !failed
      ? null
      : params.get("error") === "access_denied"
        ? "Sign-in was cancelled."
        : "Sign-in didn't work. Please try again.",
  );
  const [busy, startBusy] = useTransition();

  // Back from Google without signing in: keep the message, but take it out of
  // the address, so a copied link doesn't show it to someone else.
  useEffect(() => {
    if (failed) window.history.replaceState(null, "", window.location.pathname);
  }, [failed]);

  const signedIn = name !== null;
  useEffect(() => {
    if (signedIn) renewSession().catch(() => {}); // not urgent: the next visit tries again
  }, [signedIn]);

  const run = (action: () => Promise<void>, whenItFails: string) =>
    startBusy(async () => {
      setMessage(null);
      try {
        await action();
      } catch {
        setMessage(whenItFails);
      }
    });

  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <p role="status" className={message ? "rounded-note bg-paper px-3 py-1" : "sr-only"}>
        {message}
      </p>
      <p className="rounded-note bg-paper/80 px-3 py-1">
        {signedIn ? (
          <>
            signed in as <span className="wrap-anywhere">{name}</span> ·{" "}
            <button
              type="button"
              className={LINK}
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await signOut();
                  router.refresh();
                }, "Couldn't sign out. Please try again.")
              }
            >
              sign out
            </button>
          </>
        ) : (
          <button
            type="button"
            className={LINK}
            disabled={busy}
            onClick={() => run(signInWithGoogle, "Sign-in couldn't start. Please try again.")}
          >
            {busy ? "opening Google…" : "sign in"}
          </button>
        )}
      </p>
    </div>
  );
}
