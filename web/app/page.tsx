import { TempCountdownSamples } from "@/components/TempCountdownSamples";

// Placeholder home: an empty cork board. The real homepage
// ("Which batch?" box + Create a thread) is task T4.4.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center px-5 py-12 sm:py-20">
      <h1 className="-rotate-2 rounded-note bg-paper px-6 py-3 text-3xl font-bold tracking-tight shadow-pinned sm:text-5xl">
        MU What&rsquo;s Left
      </h1>
      <p className="mt-16 rotate-1 rounded-note bg-paper/90 px-4 py-2 text-base shadow-pinned">
        Nothing pinned here yet.
      </p>
      {/* TEMPORARY (T2.3): remove in T2.9 */}
      <TempCountdownSamples />
    </main>
  );
}
