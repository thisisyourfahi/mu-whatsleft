"use client";

import { useEffect } from "react";
import { PaperLink, PaperNote } from "@/components/PaperNote";

/** When a page breaks, most likely because the database didn't answer. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);

  return (
    <main className="flex flex-1 flex-col items-center px-4 py-12 sm:px-6 sm:py-20">
      <title>Something went wrong · MU What&apos;s Left</title>
      <PaperNote title="Something went wrong">
        <p>This page couldn&rsquo;t load. It usually works again in a moment.</p>
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-note bg-ink px-6 py-3 font-bold text-paper"
        >
          Try again
        </button>
        <PaperLink href="/">Go to the homepage</PaperLink>
      </PaperNote>
    </main>
  );
}
