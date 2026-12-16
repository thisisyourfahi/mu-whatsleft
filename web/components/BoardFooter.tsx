import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { getMadeBy } from "@/lib/made-by";
import { can, roleFor } from "@/lib/permissions";
import { Account } from "./Account";
import { PaperLink } from "./PaperNote";
import { ReportLink } from "./ReportLink";
import { ViewCount } from "./ViewCount";

/**
 * The small print under a board or archive: signing in, the homepage,
 * "privacy", "developed by" and "report", then who made it and how often it
 * was opened (at the top right on laptops). What needs another look in the
 * database follows on its own, so the board never waits for it.
 */
export function BoardFooter({ threadKey, views }: { threadKey: string; views: number }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <Suspense fallback={null}>
        <Account threadKey={threadKey} />
      </Suspense>
      <div className="rounded-note bg-paper/80 px-3 py-1 text-center">
        <PaperLink href="/">MU What&rsquo;s Left</PaperLink>
        {" · "}
        <PaperLink href="/privacy">privacy</PaperLink>
        {" · "}
        <PaperLink href="/developed-by">developed&nbsp;by</PaperLink>
        <Suspense fallback={null}>
          <Report threadKey={threadKey} />
        </Suspense>
      </div>
      {/* On laptops in the page's top right corner, where its list opens over the cards. */}
      <div className="flex flex-wrap items-start justify-center gap-x-2 rounded-note bg-paper/80 px-3 py-1 text-xs lg:absolute lg:top-4 lg:right-4 lg:z-10 lg:max-w-sm lg:bg-paper lg:shadow-pinned">
        <Suspense fallback={null}>
          <Makers threadKey={threadKey} />
        </Suspense>
        <ViewCount key={threadKey} threadKey={threadKey} views={views} />
      </div>
    </div>
  );
}

/** "made by Karim", which opens into a list when there are editors too. */
async function Makers({ threadKey }: { threadKey: string }) {
  const madeBy = await getMadeBy(threadKey).catch((error: unknown) => {
    // Everyone can still use the board, so this must not take it down.
    console.error("Couldn't load who made the board:", error);
    return null;
  });
  if (!madeBy) return null;
  const { creator, editors } = madeBy;
  return (
    <>
      {editors.length === 0 ? (
        <span className="wrap-anywhere">made by {creator}</span>
      ) : (
        <details className="group wrap-anywhere">
          {/* Easier to tap than it looks. */}
          <summary className="-mx-3 -my-2 cursor-pointer px-3 py-2 list-none [&::-webkit-details-marker]:hidden">
            made by {creator} + {editors.length} {editors.length === 1 ? "editor" : "editors"}{" "}
            <span aria-hidden="true" className="inline-block group-open:rotate-180">
              ▾
            </span>
          </summary>
          <ul className="pt-2 pb-1">
            <li>{creator} (creator)</li>
            {editors.map((name, i) => (
              <li key={i}>{name} (editor)</li>
            ))}
          </ul>
        </details>
      )}
      <span aria-hidden="true">·</span>
    </>
  );
}

/** Not for admins: they deal with the board themselves. */
async function Report({ threadKey }: { threadKey: string }) {
  const user = await getCurrentUser();
  if (!can(roleFor(null, user), "reportThread")) return null;
  return (
    <>
      {" · "}
      <ReportLink threadKey={threadKey} name={user?.name ?? null} />
    </>
  );
}
