"use client";

import { countdownParts, formatCountdown, isDueSoon, isPastDue } from "@/lib/time";
import { useNow } from "./useNow";

type Props = {
  dueAt: Date;
  className?: string;
};

/**
 * Live countdown: "3d 04h 12m 09s", red under 24 h, a "Time's up" stamp once
 * past.
 *
 * - Reads the shared clock (useNow), so it ticks with every other countdown.
 * - On the server and during hydration the clock is null: we render an
 *   invisible placeholder of the same size, so nothing jumps when it appears.
 * - Two halves ("3d 04h" / "12m 09s") that never break inside, so on a narrow
 *   card it wraps onto two lines instead of clipping.
 * - role="timer" is not announced on every change, so screen readers aren't
 *   flooded every second. The card's spoken label carries the time left (T7.3).
 */
export function Countdown({ dueAt, className = "" }: Props) {
  const now = useNow();

  if (now === null) {
    return (
      <span className={`${className} invisible`} aria-hidden="true">
        <Halves text="0d 00h 00m 00s" />
      </span>
    );
  }

  if (isPastDue(dueAt, now)) {
    return (
      <span role="timer" className={className}>
        <span className="stamp">Time&rsquo;s up</span>
      </span>
    );
  }

  const soon = isDueSoon(dueAt, now);
  return (
    <span role="timer" className={`${className} font-bold ${soon ? "text-danger" : ""}`}>
      <Halves text={formatCountdown(countdownParts(dueAt, now))} />
    </span>
  );
}

/** "3d 04h 12m 09s" → two unbreakable halves with one breakable space between. */
function Halves({ text }: { text: string }) {
  const [d, h, m, s] = text.split(" ");
  return (
    <>
      <span className="whitespace-nowrap">
        {d} {h}
      </span>{" "}
      <span className="whitespace-nowrap">
        {m} {s}
      </span>
    </>
  );
}
