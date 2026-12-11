import { TempCardGrid } from "@/components/TempCardGrid";

// Placeholder home: an empty cork board. The real homepage
// ("Which batch?" box + Create a thread) is task T4.4.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center px-4 py-12 sm:px-6 sm:py-20">
      <h1 className="-rotate-2 rounded-note bg-paper px-6 py-3 text-3xl font-bold tracking-tight shadow-pinned sm:text-5xl">
        MU What&rsquo;s Left
      </h1>
      {/* TEMPORARY (T2.4): sample board, remove in T2.9 */}
      <p className="mt-10 rotate-1 rounded-note bg-paper/90 px-4 py-2 text-base shadow-pinned">
        Sample board (temporary)
      </p>
      <TempCardGrid />
    </main>
  );
}
