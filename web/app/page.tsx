import type { Metadata } from "next";
import { Suspense } from "react";
import { Account } from "@/components/Account";
import { HomeCards, SignInCard } from "@/components/HomeCards";
import { PaperLink } from "@/components/PaperNote";
import { YourThreads } from "@/components/YourThreads";
import { getCurrentUser } from "@/lib/auth";
import { getThreadsOf } from "@/lib/threads";

// The one page for search engines to find: see app/layout.tsx.
export const metadata: Metadata = { robots: { index: true } };

// Ready-made, so it shows at once, except for the parts that depend on who is
// signed in. Those follow on their own.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center px-4 py-12 sm:px-6">
      <h1 className="-rotate-2 rounded-note bg-paper px-6 py-3 text-center text-3xl font-bold tracking-tight shadow-pinned sm:text-5xl">
        MU What&rsquo;s Left
      </h1>

      <Suspense fallback={null}>
        <Threads />
      </Suspense>

      <HomeCards
        signIn={
          <Suspense fallback={<SignInCard signedIn={false} />}>
            <SignIn />
          </Suspense>
        }
      />

      <footer className="mt-auto flex flex-col items-center gap-3 pt-16 text-sm">
        <Suspense fallback={null}>
          <Account />
        </Suspense>
        {/* Google asks for the privacy link on the homepage. */}
        <p className="rounded-note bg-paper/80 px-3 py-1">
          <PaperLink href="/privacy">privacy</PaperLink>
          {" · "}
          <PaperLink href="/developed-by">developed&nbsp;by</PaperLink>
        </p>
      </footer>
    </main>
  );
}

async function SignIn() {
  return <SignInCard signedIn={(await getCurrentUser()) !== null} />;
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
