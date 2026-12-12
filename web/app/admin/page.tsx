import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminBoards } from "@/components/AdminBoards";
import { OpenBoardForm } from "@/components/OpenBoardForm";
import { PaperLink } from "@/components/PaperNote";
import { findAnyBoard, getAdmin, getReportedBoards, MAX_REPORTS_SHOWN } from "@/lib/admin";

type Props = Pick<PageProps<"/admin">, "searchParams">;

/** Everyone else sees the same as for a page that doesn't exist. */
export async function generateMetadata(): Promise<Metadata> {
  const title = (await getAdmin()) ? "Reports" : "Page not found";
  return { title: `${title} · MU What's Left`, robots: { index: false } };
}

export default function AdminPage({ searchParams }: Props) {
  return (
    <main className="flex flex-1 flex-col items-center px-4 py-12 sm:px-6">
      <Suspense fallback={<p className="mt-10 rounded-note bg-paper/90 px-4 py-2 shadow-pinned">Loading…</p>}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** Open reports, or with ?board=… that one board, reported or not. */
async function Reports({ searchParams }: Props) {
  const admin = await getAdmin();
  if (!admin) notFound();
  const { board } = await searchParams;
  const wanted = typeof board === "string" ? board.trim().slice(0, 300) : "";
  const found = wanted ? await findAnyBoard(admin, wanted) : null;
  const boards = wanted ? (found ? [found] : []) : await getReportedBoards(admin);
  const count = boards.reduce((n, b) => n + b.reports.length, 0);

  return (
    <>
      <h1 className="-rotate-1 rounded-note bg-paper px-6 py-3 text-center text-3xl font-bold shadow-pinned sm:text-4xl">
        Reports
      </h1>
      <div className="mt-8 flex w-full max-w-2xl flex-col items-center gap-6">
        <OpenBoardForm wanted={wanted} />

        <AdminBoards
          boards={boards}
          emptyNote={wanted ? "There's no board or archive at this address." : "No open reports."}
        />
        {!wanted && count === MAX_REPORTS_SHOWN && (
          <p className="rounded-note bg-paper px-4 py-2 shadow-pinned">
            These are the newest {MAX_REPORTS_SHOWN}. Older ones follow as you deal with them.
          </p>
        )}
        <p className="rounded-note bg-paper/80 px-3 py-1 text-sm">
          <PaperLink href="/">MU What&rsquo;s Left</PaperLink>
        </p>
      </div>
    </>
  );
}
