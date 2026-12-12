"use client";

import { useState } from "react";
import type { EditResult } from "@/app/[slug]/actions";
import { deleteAnyBoardAction, dismissReportsAction, takeOverAction } from "@/app/admin/actions";
import type { AdminBoard, BoardReport } from "@/lib/admin";
import { formatDue } from "@/lib/time";
import { DeleteForm } from "./DeleteForm";
import { PaperLink } from "./PaperNote";
import { LINK, NoteLine, Question, useEdit, type Note } from "./Sheet";

/** Boards an admin can act on, each with its open reports. */
export function AdminBoards({ boards, emptyNote }: { boards: AdminBoard[]; emptyNote: string }) {
  // Up here, because a board often leaves the list once it's dealt with.
  const [done, setDone] = useState<Note | null>(null);
  return (
    <>
      <div className={done ? "rounded-note bg-paper px-4 py-2 shadow-pinned" : "sr-only"}>
        <NoteLine note={done} />
      </div>
      {boards.length === 0 ? (
        <p className="rounded-note bg-paper px-6 py-4 text-center shadow-pinned">{emptyNote}</p>
      ) : (
        <ul className="flex w-full flex-col gap-6">
          {boards.map((board) => (
            <Board
              key={board.key}
              board={board}
              onStart={() => setDone(null)}
              onDone={(text) => setDone({ text, bad: false })}
            />
          ))}
        </ul>
      )}
    </>
  );
}

type BoardProps = { board: AdminBoard; onStart: () => void; onDone: (text: string) => void };

function Board({ board, onStart, onDone }: BoardProps) {
  const { key, kind, title, path, address, tasks, isYours, reports } = board;
  const [asking, setAsking] = useState<"take-over" | "delete" | null>(null);
  const { busy, note, run } = useEdit();

  const send = (action: () => Promise<EditResult>, text: string) => {
    onStart();
    run(action, () => {
      setAsking(null);
      onDone(text);
    });
  };

  return (
    <li className="flex flex-col gap-4 rounded-note bg-paper px-5 py-5 shadow-pinned sm:px-6">
      <div>
        <h2 className="text-xl font-bold wrap-anywhere">{title}</h2>
        {kind === "gone" ? (
          <p>This board isn&rsquo;t there any more.</p>
        ) : (
          <p className="wrap-anywhere">
            <PaperLink href={path}>{path}</PaperLink> ·{" "}
            {[
              kind === "archive" && "archived",
              tasks === 1 ? "1 task" : `${tasks} tasks`,
              isYours && "yours",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
      </div>

      {reports.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {reports.map((report) => (
            <li key={report.id} className="border-l-4 border-ink/30 pl-3">
              <p className="wrap-anywhere whitespace-pre-line">{report.reason}</p>
              <p className="text-sm wrap-anywhere opacity-80">
                {formatDue(report.sentAt)} · {sender(report.from)}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p>No open reports.</p>
      )}

      {asking === "delete" ? (
        <DeleteForm
          address={address}
          tasks={tasks}
          busy={busy}
          note={note}
          onKeep={() => setAsking(null)}
          onDelete={(typed) => send(() => deleteAnyBoardAction(key, typed), `Deleted ${address}.`)}
        />
      ) : asking === "take-over" ? (
        <Question
          text={`Take over ${address}? You become its creator. Its old creator and all its editors can't change it any more. The tasks stay.`}
          no="Not now"
          yes="Take over"
          onNo={() => setAsking(null)}
          onYes={() => {
            setAsking(null);
            send(() => takeOverAction(key), `${address} is yours now.`);
          }}
        />
      ) : (
        <>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {reports.length > 0 && (
              <button
                type="button"
                className={`${LINK} py-1`}
                disabled={busy}
                onClick={() =>
                  send(
                    () => dismissReportsAction(reports.map((r) => r.id)),
                    reports.length === 1 ? "Report dismissed." : "Reports dismissed.",
                  )
                }
              >
                {reports.length === 1 ? "Dismiss the report" : `Dismiss all ${reports.length} reports`}
              </button>
            )}
            {kind === "thread" && !isYours && (
              <button type="button" className={`${LINK} py-1`} disabled={busy} onClick={() => setAsking("take-over")}>
                Take over
              </button>
            )}
            {kind !== "gone" && (
              <button
                type="button"
                className={`${LINK} py-1 text-danger`}
                disabled={busy}
                onClick={() => setAsking("delete")}
              >
                Delete
              </button>
            )}
          </div>
          <NoteLine note={note} />
        </>
      )}
    </li>
  );
}

function sender(from: BoardReport["from"]): string {
  if (from === "signed-out") return "someone signed out";
  if (from === "deleted-account") return "an account that's gone";
  return `${from.name} (${from.email})`;
}
