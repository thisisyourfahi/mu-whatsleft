"use client";

import { startTransition, useActionState, useState } from "react";
import { createThreadAction, type CreateState } from "@/app/new/actions";
import { signInWithGoogle } from "@/lib/auth-client";
import {
  checkNewThread,
  MAX_TITLE_LENGTH,
  newThreadHref,
  type FieldErrors,
  type NewThreadFields,
} from "@/lib/new-thread";
import { buildSlug } from "@/lib/slug";
import { BatchFields, Field, FIELD } from "./BatchFields";
import { PaperLink } from "./PaperNote";

const BUTTON =
  "w-full cursor-pointer rounded-note bg-ink px-4 py-3 font-bold text-paper disabled:cursor-default disabled:opacity-60";

/**
 * Four fields for the address, an optional title, and Create. Signed out, the
 * button signs in instead and comes back here with the fields still filled.
 */
export function CreateThreadForm({
  initial,
  signedIn,
  signInFailed,
}: {
  initial: NewThreadFields;
  signedIn: boolean;
  signInFailed: boolean;
}) {
  const [fields, setFields] = useState(initial);
  const [state, create, creating] = useActionState<CreateState, FormData>(createThreadAction, {});
  // Errors found here, before asking the server; undefined until Create is pressed.
  const [localErrors, setLocalErrors] = useState<FieldErrors>();
  // The server's answer is about the fields as they were; editing makes it stale.
  const [answered, setAnswered] = useState<CreateState>();
  const [signInMessage, setSignInMessage] = useState(
    signInFailed ? "You weren't signed in. Please try again." : null,
  );

  const answer = state === answered ? {} : state;
  const errors = localErrors ?? answer.errors ?? {};
  const slug = buildSlug(fields);

  const change = (name: keyof NewThreadFields, value: string) => {
    setFields((before) => ({ ...before, [name]: value }));
    setLocalErrors(undefined);
    setAnswered(state);
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-4 text-left"
      onSubmit={(e) => {
        // Not `action={create}`: React would clear the form afterwards.
        e.preventDefault();
        const checked = checkNewThread(fields);
        setLocalErrors(checked.ok ? undefined : checked.errors);
        if (!checked.ok) return;
        const form = new FormData(e.currentTarget);
        startTransition(() => create(form));
      }}
    >
      <BatchFields value={fields} onChange={change} errors={errors} />

      <Field label="Title (optional)" hint="Without one, the board is named after its address." error={errors.title}>
        {(aria) => (
          <input
            {...aria}
            name="title"
            className={FIELD}
            value={fields.title}
            maxLength={MAX_TITLE_LENGTH}
            autoComplete="off"
            onChange={(e) => change("title", e.target.value)}
          />
        )}
      </Field>

      <p className="text-sm" aria-live="polite">
        Address: {slug ? <strong>/{slug}</strong> : "fill in all four fields"}
        <br />
        It can&rsquo;t be changed later.
      </p>

      <div role="status">
        {answer.taken && (
          <p className="font-bold">
            Someone already made this one. <PaperLink href={`/${answer.taken}`}>See /{answer.taken}</PaperLink>
          </p>
        )}
        {(answer.message ?? signInMessage) && (
          <p className="font-bold text-danger">{answer.message ?? signInMessage}</p>
        )}
      </div>

      {signedIn ? (
        <button type="submit" className={BUTTON} disabled={creating}>
          {creating ? "Creating…" : "Create"}
        </button>
      ) : (
        <button
          type="button"
          className={BUTTON}
          onClick={() =>
            signInWithGoogle(newThreadHref(fields)).catch(() =>
              setSignInMessage("Sign-in couldn't start. Please try again."),
            )
          }
        >
          Sign in with Google to create
        </button>
      )}
    </form>
  );
}
