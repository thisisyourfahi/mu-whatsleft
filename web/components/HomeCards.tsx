"use client";

import { useState, useTransition, type ReactNode } from "react";
import { signInWithGoogle } from "@/lib/auth-client";
import { tonight } from "@/lib/time";
import { Countdown } from "./Countdown";
import { FindCard } from "./FindCard";
import { HomeCard } from "./HomeCard";
import { PaperLink } from "./PaperNote";
import { useNow } from "./useNow";

const Title = ({ children }: { children: ReactNode }) => <p className="home-title">{children}</p>;

/**
 * What the site does, as a board of its own.
 * `signIn` is a SignInCard, passed in because who's signed in follows later.
 */
export function HomeCards({ signIn }: { signIn: ReactNode }) {
  return (
    <ul className="card-grid home-grid mt-10 w-full max-w-[984px]">
      <HomeCard
        place="slogan"
        tilt={-1}
        front={<Title>Never miss a deadline again</Title>}
        back={
          <>
            <p className="font-bold">One board per batch.</p>
            <p>Every assignment, quiz and exam your batch still has due, soonest first.</p>
          </>
        }
      />
      <FindCard />
      <HomeCard
        place="flip"
        color="assignment"
        tilt={-0.8}
        front={
          <>
            <Title>Tap a card once to flip it</Title>
            <p className="card-due">Tonight · 11:59 PM</p>
            <Tonight />
          </>
        }
        back={
          <>
            <p className="font-bold">This is the back.</p>
            <p>On a board, you&rsquo;ll find the course, the details and the due date here.</p>
            <p className="card-due">Flips back by itself.</p>
          </>
        }
      />
      <HomeCard
        place="tick"
        color="project"
        tilt={1.2}
        front={
          <>
            <Title>Done? Tap twice</Title>
            <p className="card-due">Try it</p>
          </>
        }
        back={<p>Ticked cards fade. Only you see your ticks.</p>}
      />
      {signIn}
      <HomeCard
        place="report"
        color="exam"
        tilt={-1}
        front={<Title>See something wrong?</Title>}
        back={<p>Every board has a report link at the bottom.</p>}
      />
      <HomeCard
        place="create"
        color="ct"
        tilt={0.8}
        front={<Title>No board for your batch?</Title>}
        back={<p>Make it, then share the link.</p>}
        action={<PaperLink href="/new">Create a board</PaperLink>}
      />
    </ul>
  );
}

function Tonight() {
  const now = useNow();
  // Before the clock starts, Countdown only keeps the space free.
  return <Countdown dueAt={now ? tonight(now) : new Date(0)} className="card-countdown block" />;
}

export function SignInCard({ signedIn }: { signedIn: boolean }) {
  return (
    <HomeCard
      place="signin"
      color="quiz"
      tilt={1}
      front={
        <>
          <Title>No account needed</Title>
          <p className="card-due">So why sign in?</p>
        </>
      }
      back={
        signedIn ? (
          <p>You&rsquo;re signed in, so your ticks follow you to your other devices.</p>
        ) : (
          <p>Sign in only to sync your ticks across devices, or to make a board.</p>
        )
      }
      action={!signedIn && <SignInButton />}
    />
  );
}

function SignInButton() {
  const [failed, setFailed] = useState(false);
  const [busy, startBusy] = useTransition();
  return (
    <>
      <p role="status" className={failed ? "font-bold text-danger" : "sr-only"}>
        {failed && "That didn’t start. Try again."}
      </p>
      <button
        type="button"
        className="cursor-pointer text-left font-bold underline decoration-2 underline-offset-4 disabled:cursor-default disabled:opacity-60"
        disabled={busy}
        onClick={() =>
          startBusy(async () => {
            setFailed(false);
            await signInWithGoogle().catch(() => setFailed(true));
          })
        }
      >
        {busy ? "opening Google…" : "Sign in with Google"}
      </button>
    </>
  );
}
