import { Suspense } from "react";
import { Account } from "@/components/Account";
import { FindBoard } from "@/components/FindBoard";
import { YourThreads } from "@/components/YourThreads";
import { getCurrentUser } from "@/lib/auth";
import { getThreadsOf } from "@/lib/threads";

// Ready-made, so it shows at once, except for the two parts that depend on who
// is signed in. Those follow on their own.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center px-4 py-12 sm:px-6 sm:py-20">
      <h1 className="-rotate-2 rounded-note bg-paper px-6 py-3 text-center text-3xl font-bold tracking-tight shadow-pinned sm:text-5xl">
        MU What&rsquo;s Left
      </h1>

      <section className="mt-10 w-full max-w-md -rotate-1 rounded-note bg-paper px-6 py-8 shadow-pinned">
        <h2 className="text-center text-2xl font-bold">Never miss a deadline again</h2>
        <p className="mt-3 mb-6 text-center">
          One board per batch, with every deadline counting down.
        </p>
        <FindBoard />
      </section>

      <Suspense fallback={null}>
        <Threads />
      </Suspense>

      <footer className="mt-auto pt-16 text-sm">
        <Suspense fallback={null}>
          <Account />
        </Suspense>
      </footer>
    </main>
  );
}

async function Threads() {
  const user = await getCurrentUser();
  if (!user) return null;
  const threads = await getThreadsOf(user).catch((error: unknown) => {
    // The rest of the homepage is still useful without this list.
    console.error("Couldn't load someone's threads:", error);
    return null;
  });
  return threads && <YourThreads {...threads} />;
}
