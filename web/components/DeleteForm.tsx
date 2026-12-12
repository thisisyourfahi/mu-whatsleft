import { useState } from "react";
import { isAddressOf } from "@/lib/settings-fields";
import { BUTTON, Field, FIELD } from "./BatchFields";
import { NoteLine, SECOND_BUTTON, type Note } from "./Sheet";

type Props = {
  /** What has to be typed. */
  address: string;
  /** How many tasks go with it. */
  tasks: number;
  busy: boolean;
  note: Note | null;
  /** Whether something is typed, so a panel doesn't close by accident. */
  onUnsaved?: (is: boolean) => void;
  onKeep: () => void;
  onDelete: (typed: string) => void;
};

/** "Delete this board for good?", confirmed by typing its address. */
export function DeleteForm({ address, tasks, busy, note, onUnsaved, onKeep, onDelete }: Props) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string>();

  return (
    <form
      noValidate
      className="flex flex-col gap-3 rounded-note border-2 border-danger p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        if (!isAddressOf(address, typed)) return setError(`Type ${address} to delete the board.`);
        onDelete(typed);
      }}
    >
      <p className="wrap-anywhere">
        <strong>Delete this board for good?</strong> Its{" "}
        {tasks > 0 && `${tasks} ${tasks === 1 ? "task" : "tasks"} and `}everyone&rsquo;s ticks go with it, and it
        can&rsquo;t be undone.
      </p>
      <Field label={`Type the board's address to confirm: ${address}`} error={error}>
        {(aria) => (
          <input
            {...aria}
            name="confirm"
            autoFocus
            className={`${FIELD} min-h-11`}
            value={typed}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            onChange={(e) => {
              setTyped(e.target.value);
              onUnsaved?.(e.target.value !== "");
              setError(undefined);
            }}
          />
        )}
      </Field>
      <NoteLine note={note} />
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          className={SECOND_BUTTON}
          disabled={busy}
          onClick={() => {
            onUnsaved?.(false);
            onKeep();
          }}
        >
          Keep it
        </button>
        <button type="submit" className={BUTTON} disabled={busy}>
          {busy ? "Deleting…" : "Delete"}
        </button>
      </div>
    </form>
  );
}
