import type { Metadata } from "next";
import { PaperLink, PaperNote } from "@/components/PaperNote";

export const metadata: Metadata = { title: "Page not found · MU What's Left" };

/** For addresses that can never be a thread (an unused one gets its own note). */
export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center px-4 py-12 sm:px-6 sm:py-20">
      <PaperNote title="Page not found">
        <p>There&rsquo;s nothing at this address.</p>
        <PaperLink href="/">Go to the homepage</PaperLink>
      </PaperNote>
    </main>
  );
}
