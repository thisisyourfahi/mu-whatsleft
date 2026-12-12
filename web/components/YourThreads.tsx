import Link from "next/link";
import type { ThreadSummary } from "@/lib/threads";

/** "Your threads" on the homepage. Shows nothing at all when there are none. */
export function YourThreads({
  active,
  archived,
}: {
  active: ThreadSummary[];
  archived: ThreadSummary[];
}) {
  if (active.length + archived.length === 0) return null;
  return (
    <section className="mt-10 w-full max-w-md rotate-1 rounded-note bg-paper px-6 py-6 shadow-pinned">
      <h2 className="text-xl font-bold">Your threads</h2>
      <List threads={active} />
      {archived.length > 0 && (
        <>
          <h3 className="mt-6 font-bold">Archived</h3>
          <List threads={archived} archived />
        </>
      )}
    </section>
  );
}

function List({ threads, archived = false }: { threads: ThreadSummary[]; archived?: boolean }) {
  return (
    <ul className="mt-3 flex flex-col gap-3">
      {threads.map(({ href, title, isCreator, open }) => {
        const notes = [
          !archived && (open === 0 ? "nothing open" : `${open} open`),
          !isCreator && "you're an editor",
        ].filter(Boolean);
        return (
          <li key={href}>
            <Link href={href} className="font-bold underline decoration-2 underline-offset-4 wrap-anywhere">
              {title}
            </Link>
            {notes.length > 0 && <p className="text-sm opacity-80">{notes.join(" · ")}</p>}
          </li>
        );
      })}
    </ul>
  );
}
