"use client";

import { FIELD } from "./BatchFields";
import { PaperLink } from "./PaperNote";

/** Opens any board or archive on the admin page, reported or not. */
export function OpenBoardForm({ wanted }: { wanted: string }) {
  return (
    <form action="/admin" className="w-full rounded-note bg-paper px-5 py-5 shadow-pinned sm:px-6">
      <label htmlFor="board" className="mb-1 block text-sm font-bold">
        Open any board or archive
      </label>
      <div className="flex gap-2">
        <input
          // So the field follows the address bar.
          key={wanted}
          id="board"
          name="board"
          className={`${FIELD} min-h-11 min-w-0`}
          defaultValue={wanted}
          placeholder="cse-60-a-3.3"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        <button type="submit" className="cursor-pointer rounded-note bg-ink px-4 font-bold text-paper">
          Open
        </button>
      </div>
      {wanted && (
        <p className="mt-3">
          <PaperLink href="/admin">Back to all reports</PaperLink>
        </p>
      )}
    </form>
  );
}
