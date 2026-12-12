import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { cache, Suspense } from "react";
import { Account } from "@/components/Account";
import { Board } from "@/components/Board";
import { PaperLink } from "@/components/PaperNote";
import { threadTitle } from "@/lib/slug";
import { getArchive } from "@/lib/threads";
import { formatDay } from "@/lib/time";

// The tab title and the page both need the archive; this asks the database once.
const loadArchive = cache(getArchive);

export async function generateMetadata({ params }: PageProps<"/archive/[archiveSlug]">): Promise<Metadata> {
  const { archiveSlug } = await params;
  if (archiveSlug !== archiveSlug.toLowerCase()) return {};
  const archive = await loadArchive(archiveSlug);
  if (!archive) return { title: "Not found · MU What's Left", robots: { index: false } };
  const title = threadTitle({ title: archive.title, slug: archive.originalSlug });
  return {
    title: `${title} (archived) · MU What's Left`,
    description: `What ${title} had due. Archived, so it no longer changes.`,
  };
}

/** A finished semester: its board as it was, which nobody can change any more. */
export default function ArchivePage({ params }: PageProps<"/archive/[archiveSlug]">) {
  return (
    <main className="flex flex-1 flex-col items-center px-4 py-12 sm:px-6 sm:py-20">
      <Suspense fallback={<p className="mt-10 rounded-note bg-paper/90 px-4 py-2 shadow-pinned">Loading…</p>}>
        {params.then(({ archiveSlug }) => (
          <Archive slug={archiveSlug} />
        ))}
      </Suspense>
    </main>
  );
}

async function Archive({ slug: typed }: { slug: string }) {
  const slug = typed.toLowerCase();
  if (slug !== typed) permanentRedirect(`/archive/${slug}`);
  const archive = await loadArchive(slug);
  if (!archive) notFound();
  return (
    <Board
      threadKey={archive.key}
      title={threadTitle({ title: archive.title, slug: archive.originalSlug })}
      tasks={archive.tasks}
      archivedOn={formatDay(archive.archivedAt)}
      emptyNote="It had no tasks."
      footer={
        <div className="flex flex-col items-center gap-3">
          {/* Ticks still work here, and still follow the account. */}
          <Suspense fallback={null}>
            <Account threadKey={archive.key} />
          </Suspense>
          <p className="rounded-note bg-paper/80 px-3 py-1">
            <PaperLink href="/">MU What&rsquo;s Left</PaperLink>
          </p>
        </div>
      }
    />
  );
}
