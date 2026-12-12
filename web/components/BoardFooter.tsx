import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { can, roleFor } from "@/lib/permissions";
import { Account } from "./Account";
import { PaperLink } from "./PaperNote";
import { ReportLink } from "./ReportLink";

/**
 * The small print under a board or archive: signing in, the homepage,
 * "privacy" and "report". What depends on who's signed in follows on its own, so the board
 * never waits for it.
 */
export function BoardFooter({ threadKey }: { threadKey: string }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <Suspense fallback={null}>
        <Account threadKey={threadKey} />
      </Suspense>
      <div className="rounded-note bg-paper/80 px-3 py-1 text-center">
        <PaperLink href="/">MU What&rsquo;s Left</PaperLink>
        {" · "}
        <PaperLink href="/privacy">privacy</PaperLink>
        <Suspense fallback={null}>
          <Report threadKey={threadKey} />
        </Suspense>
      </div>
    </div>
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
