import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PaperLink } from "@/components/PaperNote";
import { KEEP_REPORTS_DAYS } from "@/lib/admin";

/*
 * What the site knows about people, in plain words. Google asks for this page
 * (linked from the homepage) before everyone may sign in.
 *
 * It has to stay true: whatever changes what's saved about people (see
 * lib/auth-options.ts, lib/report-thread.ts, lib/db-schema.ts) changes this
 * page and its date too.
 */

const LAST_CHANGED = "16 December 2026";
const CONTACT = "fahiyanofficial@gmail.com";

export const metadata: Metadata = {
  title: "Privacy · MU What's Left",
  description: "What MU What's Left saves about you, who can see it, and how to have it deleted.",
};

export default function PrivacyPage() {
  return (
    <main className="flex flex-1 flex-col items-center px-4 py-12 sm:px-6 sm:py-20">
      <article className="mt-10 w-full max-w-2xl rounded-note bg-paper px-6 py-8 wrap-anywhere shadow-pinned sm:px-10">
        <h1 className="text-2xl font-bold">Privacy</h1>
        <p className="mt-4">
          MU What&rsquo;s Left is a student project. It has no ads and no trackers, and nothing about you is ever sold.
        </p>

        <Part title="Without an account">
          <p>
            You can see every board and tick tasks without signing in. Your ticks, and the board you last looked
            for, are saved only in your own browser.
          </p>
          <p>We count how often each board is opened, but not who opened it.</p>
        </Part>

        <Part title="If you sign in with Google">
          <p>We save your name, your email address and your Google account&rsquo;s ID number. We use them to:</p>
          <ul className="list-disc space-y-1 pl-6">
            <li>know it&rsquo;s you when you come back</li>
            <li>keep your ticks the same on all your devices</li>
            <li>know which boards you can edit</li>
          </ul>
          <p>
            We don&rsquo;t keep your profile picture, we never see your password, and we can&rsquo;t open anything
            else in your Google account. A cookie keeps you signed in for 30 days after your last visit. It does nothing
            else.
          </p>
        </Part>

        <Part title="Who can see what">
          <ul className="list-disc space-y-1 pl-6">
            <li>Boards are public: anyone with the address can read their title and tasks, so keep private things off them.</li>
            <li>
              A board shows the first name of the person who made it and of its editors, to everyone. It doesn&rsquo;t show
              who added a task.
            </li>
            <li>If you&rsquo;re added as an editor, the people who can edit that board see your email address.</li>
            <li>Other people on the site can&rsquo;t see your ticks.</li>
          </ul>
        </Part>

        <Part title="If you report a board">
          <p>
            If you&rsquo;re signed in, the site&rsquo;s admins see your name and email address with the report. If
            you&rsquo;re not, they can&rsquo;t tell who sent it: to stop floods of reports we count them by a
            scrambled form of your IP address, which is deleted within about an hour and never saved with the report.
          </p>
          <p>Reports are deleted {KEEP_REPORTS_DAYS} days after an admin has dealt with them.</p>
        </Part>

        <Part title="Who runs it for us">
          <p>
            Google handles signing in, Vercel runs the website and MongoDB Atlas stores the data. Like most such companies, they may
            keep technical logs, such as IP addresses. We don&rsquo;t share your data with anyone else.
          </p>
          <p>We sometimes save a private copy of the database, in case something breaks.</p>
        </Part>

        <Part title="Seeing or deleting your data">
          <p>
            Write to{" "}
            <a href={`mailto:${CONTACT}`} className="font-bold underline decoration-2 underline-offset-4">
              {CONTACT}
            </a>{" "}
            from the address you sign in with. We&rsquo;ll tell you what we have about you, or delete your account and
            your ticks. You can delete boards you made yourself, in their settings.
          </p>
        </Part>

        <p className="mt-8 text-sm">Last changed {LAST_CHANGED}.</p>
        <p className="mt-4">
          <PaperLink href="/">Go to the homepage</PaperLink>
        </p>
      </article>
    </main>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 flex flex-col gap-3">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}
