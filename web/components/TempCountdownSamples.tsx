"use client";

// TEMPORARY (T2.3): three sample countdowns so the Countdown can be checked
// on the home page. Removed in T2.9, when /demo has the real board.

import { useState } from "react";
import { formatDue } from "@/lib/time";
import { Countdown } from "./Countdown";
import { useNow } from "./useNow";

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const SAMPLES = [
  { title: "Final Exam", inMs: 3 * DAY + 4 * HOUR + 12 * MIN },
  { title: "CT 2", inMs: 2 * HOUR },
  { title: "Quiz 3", inMs: 1 * MIN + 5 * 1000 },
];

export function TempCountdownSamples() {
  const now = useNow();
  // Fix the deadlines at the moment the page first has a clock (in the browser).
  const [base, setBase] = useState<number | null>(null);
  if (now !== null && base === null) setBase(now.getTime());
  if (base === null) return null;

  return (
    <ul className="mt-10 flex w-full max-w-md flex-col gap-4">
      {SAMPLES.map(({ title, inMs }) => {
        const dueAt = new Date(base + inMs);
        return (
          <li key={title} className="rounded-note bg-paper px-4 py-3 shadow-pinned">
            <p className="text-lg font-bold">{title}</p>
            <p className="text-sm opacity-70">{formatDue(dueAt)}</p>
            <Countdown dueAt={dueAt} className="mt-1 block text-base" />
          </li>
        );
      })}
      <li className="w-24 rounded-note bg-paper px-2 py-2 text-sm shadow-pinned">
        <p className="font-bold">Narrow</p>
        <Countdown dueAt={new Date(base + 3 * DAY + 4 * HOUR)} className="block" />
      </li>
    </ul>
  );
}
