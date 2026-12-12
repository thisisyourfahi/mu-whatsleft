"use client";

import { useRef, useState } from "react";
import { reportThreadAction } from "@/app/[slug]/actions";
import { checkReason, MAX_REASON_LENGTH } from "@/lib/report-fields";
import { BUTTON, Field, FIELD } from "./BatchFields";
import { LINK, NoteLine, SECOND_BUTTON, Sheet, useEdit } from "./Sheet";

type Props = {
  threadKey: string;
  /** Who's signed in, or null. Their account goes with the report. */
  name: string | null;
};

/** "report", in a board's footer. */
export function ReportLink(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={LINK} onClick={() => setOpen(true)}>
        report
      </button>
      {open && <ReportSheet {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function ReportSheet({ threadKey, name, onClose }: Props & { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);
  const { busy, note, setNote, run } = useEdit();

  return (
    <Sheet
      dialogRef={dialogRef}
      title="Report this board"
      canTapAway={sent || reason.trim() === ""}
      onClose={onClose}
    >
      {/* The footer's text is small and centered; this isn't part of it. */}
      <div className="flex flex-col gap-4 text-left text-base">
        {!sent && (
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (busy) return;
              const checked = checkReason(reason);
              if (!checked.ok) return setError(checked.error);
              run(
                () => reportThreadAction(threadKey, checked.value, name !== null),
                () => {
                  setSent(true);
                  setNote({ text: "Thank you. We'll take a look.", bad: false });
                },
              );
            }}
          >
            <p>For boards that are fake, offensive, or using another batch&rsquo;s address.</p>
            <Field
              label="What's wrong?"
              hint={`${MAX_REASON_LENGTH - [...reason].length} characters left`}
              error={error}
            >
              {(aria) => (
                <textarea
                  {...aria}
                  name="reason"
                  className={FIELD}
                  rows={4}
                  maxLength={MAX_REASON_LENGTH}
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setError(undefined);
                    setNote(null);
                  }}
                />
              )}
            </Field>
            <p className="text-sm wrap-anywhere">
              {name === null
                ? "You're not signed in, so we won't know who sent this."
                : `You're signed in as ${name}. The site's admins will see your name and email with this report. Nobody else will.`}
            </p>
            <button type="submit" className={BUTTON} disabled={busy}>
              {busy ? "Sending…" : "Send report"}
            </button>
          </form>
        )}
        <NoteLine note={note} />
        {sent && (
          <button type="button" autoFocus className={SECOND_BUTTON} onClick={() => dialogRef.current?.close()}>
            Close
          </button>
        )}
      </div>
    </Sheet>
  );
}
