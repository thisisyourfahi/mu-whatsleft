import { useEffect, useId, useRef, useState, useTransition, type ReactNode, type RefObject } from "react";
import type { EditResult } from "@/app/[slug]/actions";
import { BUTTON } from "./BatchFields";

/*
 * A panel over the board: from the bottom on phones, centered on larger
 * screens (.sheet in globals.css). Used by the task form and the settings.
 */

export const LINK =
  "cursor-pointer font-bold underline decoration-2 underline-offset-4 disabled:cursor-default disabled:opacity-60";
export const SECOND_BUTTON =
  "w-full cursor-pointer rounded-note border-2 border-ink px-4 py-2.5 font-bold disabled:cursor-default disabled:opacity-60";

export function Sheet({
  dialogRef,
  title,
  canTapAway,
  onClose,
  children,
}: {
  /** To close it: `dialogRef.current?.close()`, which also puts the focus back. */
  dialogRef: RefObject<HTMLDialogElement | null>;
  title: string;
  /** Whether a tap beside the panel closes it. Not when something would be lost. */
  canTapAway: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const id = useId();

  useEffect(() => {
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
    // Not a field: that would open a phone's keyboard at once.
    headingRef.current?.focus();
  }, [dialogRef]);

  return (
    <dialog
      ref={dialogRef}
      className="sheet"
      aria-labelledby={id}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget && canTapAway) dialogRef.current?.close();
      }}
    >
      <div className="flex flex-col gap-4 px-5 py-5 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <h2 ref={headingRef} id={id} tabIndex={-1} className="sheet-heading text-xl font-bold">
            {title}
          </h2>
          <button type="button" className={LINK} onClick={() => dialogRef.current?.close()}>
            close
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** "Are you sure?", in place of the buttons that led to it. The safe answer has the focus. */
export function Question({
  text,
  no,
  yes,
  onNo,
  onYes,
}: {
  text: string;
  no: string;
  yes: string;
  onNo: () => void;
  onYes: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-note border-2 border-danger p-4">
      <p role="alert" className="font-bold wrap-anywhere">
        {text}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" autoFocus className={SECOND_BUTTON} onClick={onNo}>
          {no}
        </button>
        <button type="button" className={BUTTON} onClick={onYes}>
          {yes}
        </button>
      </div>
    </div>
  );
}

export type Note = { text: string; bad: boolean };

/** How the last thing went. Always there, so screen readers announce a change. */
export function NoteLine({ note }: { note: Note | null }) {
  return (
    <p
      role="status"
      className={note ? `font-bold wrap-anywhere ${note.bad ? "text-danger" : ""}` : "sr-only"}
    >
      {note?.text}
    </p>
  );
}

/** Sends edits to the server: whether one is on its way, and what came of it. */
export function useEdit() {
  const [note, setNote] = useState<Note | null>(null);
  const [busy, startBusy] = useTransition();

  const run = (
    action: () => Promise<EditResult>,
    onDone: (result: Extract<EditResult, { ok: true }>) => void,
    onRefused?: (result: Extract<EditResult, { ok: false }>) => void,
  ) => {
    setNote(null);
    startBusy(async () => {
      const result = await action().catch(
        (): EditResult => ({ ok: false, message: "That didn't work. Check your connection and try again." }),
      );
      if (result.ok) return onDone(result);
      onRefused?.(result);
      if (result.message) setNote({ text: result.message, bad: true });
    });
  };

  return { busy, note, setNote, run };
}
