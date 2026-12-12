import Link from "next/link";
import type { ReactNode } from "react";

/** A single sheet of paper on the cork, for pages that have no board to show. */
export function PaperNote({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className="-rotate-1 mt-10 w-full max-w-md rounded-note bg-paper px-6 py-8 text-center shadow-pinned">
      <h1 className="text-2xl font-bold wrap-anywhere">{title}</h1>
      <div className="mt-4 flex flex-col items-center gap-4">{children}</div>
    </section>
  );
}

/** A link that looks like the main button of a page. */
export function PaperButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="rounded-note bg-ink px-6 py-3 font-bold text-paper">
      {children}
    </Link>
  );
}

export function PaperLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-bold underline decoration-2 underline-offset-4">
      {children}
    </Link>
  );
}
