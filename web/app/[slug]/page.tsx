import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { cache, Suspense } from "react";
import { Account } from "@/components/Account";
import { Board } from "@/components/Board";
import { LiveUpdates } from "@/components/LiveUpdates";
import { PaperButton, PaperLink, PaperNote } from "@/components/PaperNote";
import { getCurrentUser } from "@/lib/auth";
import { newThreadHref } from "@/lib/new-thread";
import { isValidSlug, parseSlug, threadTitle } from "@/lib/slug";
import { getPastTasks, getThreadBySlug, latestArchiveFor } from "@/lib/threads";

// The tab title and the page both need the thread; this asks the database once.
const loadThread = cache(getThreadBySlug);

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  // With capitals the page only redirects: keep the site's own title meanwhile.
  if (slug !== slug.toLowerCase()) return {};
  const thread = isValidSlug(slug) ? await loadThread(slug) : null;
  if (!thread) return { title: "Not found · MU What's Left", robots: { index: false } };
  const title = threadTitle(thread);
  return {
    title: `${title} · MU What's Left`,
    description: `Everything ${title} still has due, with live countdowns.`,
  };
}

export default function ThreadPage({ params }: PageProps<"/[slug]">) {
  return (
    <main className="flex flex-1 flex-col items-center px-4 py-12 sm:px-6 sm:py-20">
      {/* The cork is sent at once; the board follows when the database answers. */}
      <Suspense fallback={<p className="mt-10 rounded-note bg-paper/90 px-4 py-2 shadow-pinned">Loading…</p>}>
        {params.then(({ slug }) => (
          <Thread slug={slug} />
        ))}
      </Suspense>
    </main>
  );
}

async function Thread({ slug: typed }: { slug: string }) {
  const slug = typed.toLowerCase();
  if (!isValidSlug(slug)) notFound();
  if (slug !== typed) permanentRedirect(`/${slug}`);

  const thread = await loadThread(slug);
  if (!thread) return <NoThread slug={slug} />;
  return (
    <>
      <Board
        threadKey={thread.key}
        title={threadTitle(thread)}
        tasks={thread.tasks}
        past={pastTasksForEditor(thread.key)}
        emptyNote={thread.isNew ? "No tasks yet." : undefined}
        footer={
          <div className="flex flex-col items-center gap-3">
            {/* On its own, so the board never waits for the sign-in check. */}
            <Suspense fallback={null}>
              <Account threadKey={thread.key} />
            </Suspense>
            <p className="rounded-note bg-paper/80 px-3 py-1">
              <PaperLink href="/">MU What&rsquo;s Left</PaperLink>
            </p>
          </div>
        }
      />
      <LiveUpdates slug={slug} threadKey={thread.key} version={thread.version} />
    </>
  );
}

/** Null when the person asking may not edit this board. */
async function pastTasksForEditor(threadKey: string) {
  const user = await getCurrentUser();
  if (!user) return null;
  return getPastTasks(threadKey, user).catch((error: unknown) => {
    // Everyone can still use the board, so this must not take it down.
    console.error("Couldn't check who may edit:", error);
    return null;
  });
}

/** Nothing at this address now: it was archived, or nobody has made it yet. */
async function NoThread({ slug }: { slug: string }) {
  const archive = await latestArchiveFor(slug);
  if (archive) {
    return (
      <PaperNote title="This thread was archived">
        <p className="wrap-anywhere">
          The board that was at <strong>/{slug}</strong> is now read-only.
        </p>
        <PaperLink href={`/archive/${archive.archiveSlug}`}>See the archived board</PaperLink>
        <PaperLink href={newThreadHref(parseSlug(slug) ?? {})}>Make a new board here</PaperLink>
      </PaperNote>
    );
  }
  return (
    <PaperNote title={`Nobody has made /${slug} yet`}>
      <p>Is this your batch? Make the board and share the link.</p>
      <PaperButton href={newThreadHref(parseSlug(slug) ?? {})}>Create it</PaperButton>
      <PaperLink href="/">Go to the homepage</PaperLink>
    </PaperNote>
  );
}
