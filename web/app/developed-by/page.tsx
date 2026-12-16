import type { Metadata } from "next";
import Image from "next/image";
import { PaperLink } from "@/components/PaperNote";
import { ClaudeCode } from "./ClaudeCode";
import fahiyan from "./fahiyan.webp";
import { PhotoCard } from "./PhotoCard";

export const metadata: Metadata = {
  title: "Developed by · MU What's Left",
  description: "Who made MU What's Left.",
};

export default function DevelopedByPage() {
  return (
    <main className="flex flex-1 flex-col items-center px-4 py-12 sm:px-6 sm:py-20">
      <h1 className="-rotate-2 rounded-note bg-paper px-6 py-3 text-center text-3xl font-bold tracking-tight shadow-pinned sm:text-5xl">
        developed by
      </h1>
      <ul className="mt-12 flex flex-col items-center gap-10 sm:flex-row">
        <PhotoCard
          tilt={1}
          name="Fahiyan"
          line="api between mu students and claude"
          picture={
            // Already small, so it doesn't go through Vercel's image service.
            <Image
              src={fahiyan}
              alt="Fahiyan laughing, leaning out of a train"
              unoptimized
              preload
              draggable={false}
              className="size-full object-cover"
            />
          }
        >
          <p>CSE, 60th batch, section A.</p>
          <p>Wandered around Metropolitan University from Jan 2024 to Dec 2027.</p>
          <p>I hope you find this site useful.</p>
        </PhotoCard>
        <PhotoCard tilt={-1} name="Claude" line="wrote the code, missed no deadlines" picture={<ClaudeCode />}>
          <p>Has never had to sit a viva.</p>
          <p>Attendance: 0%. Nobody has noticed.</p>
          <p>Pulls all-nighters without coffee.</p>
          <p>Forgets everything right after the exam, like everyone else.</p>
        </PhotoCard>
      </ul>
      <p className="mt-auto pt-16 text-sm">
        <span className="rounded-note bg-paper/80 px-3 py-1">
          <PaperLink href="/">Go to the homepage</PaperLink>
        </span>
      </p>
    </main>
  );
}
