/**
 * Time helpers. All deadlines are Bangladesh time (Asia/Dhaka).
 *
 * Bangladesh is UTC+6 all year (no daylight saving), so we use a fixed offset
 * and format by hand instead of Intl. That gives byte-identical output on the
 * server and in every browser, which avoids hydration mismatches.
 *
 * Pure functions only: safe to use on the server and in the browser.
 */

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * Bangladesh date + time (as typed in a form) → the UTC instant we store.
 * `date` is "YYYY-MM-DD", `time` is 24-hour "HH:MM".
 * Throws on anything malformed or impossible (e.g. 30 February).
 */
export function dhakaToUtc(date: string, time: string): Date {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d) throw new Error(`Invalid date "${date}" (expected YYYY-MM-DD)`);
  if (!t) throw new Error(`Invalid time "${time}" (expected HH:MM)`);

  const [y, mo, day] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const [h, mi] = [Number(t[1]), Number(t[2])];
  if (h > 23 || mi > 59) throw new Error(`Invalid time "${time}"`);

  // Build the Dhaka wall-clock as if it were UTC, then check nothing rolled over.
  const wall = new Date(Date.UTC(y, mo - 1, day, h, mi));
  if (
    wall.getUTCFullYear() !== y ||
    wall.getUTCMonth() !== mo - 1 ||
    wall.getUTCDate() !== day
  ) {
    throw new Error(`Invalid date "${date}"`);
  }
  return new Date(wall.getTime() - DHAKA_OFFSET_MS);
}

/** Stored UTC instant → Bangladesh date + time for prefilling a form. */
export function utcToDhaka(dueAt: Date): { date: string; time: string } {
  const w = new Date(dueAt.getTime() + DHAKA_OFFSET_MS);
  return {
    date: `${w.getUTCFullYear()}-${pad2(w.getUTCMonth() + 1)}-${pad2(w.getUTCDate())}`,
    time: `${pad2(w.getUTCHours())}:${pad2(w.getUTCMinutes())}`,
  };
}

/** 11:59 PM today in Bangladesh, the usual deadline for "tonight". */
export const tonight = (now: Date): Date => dhakaToUtc(utcToDhaka(now).date, "23:59");

/** "21 December · 10:00 AM" (Bangladesh time, 12-hour clock). */
export function formatDue(dueAt: Date): string {
  const w = new Date(dueAt.getTime() + DHAKA_OFFSET_MS);
  const h24 = w.getUTCHours();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const ampm = h24 < 12 ? "AM" : "PM";
  return `${w.getUTCDate()} ${MONTHS[w.getUTCMonth()]} · ${h12}:${pad2(w.getUTCMinutes())} ${ampm}`;
}

/** "21 December 2026" (Bangladesh time). */
export function formatDay(day: Date): string {
  const w = new Date(day.getTime() + DHAKA_OFFSET_MS);
  return `${w.getUTCDate()} ${MONTHS[w.getUTCMonth()]} ${w.getUTCFullYear()}`;
}

export type CountdownParts = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** Whole seconds left, 0 once the deadline has passed. */
  totalSeconds: number;
};

/**
 * Time left until `dueAt`. Seconds round up, so the countdown reads
 * 0d 00h 00m 01s during the last second and 0 exactly at the deadline.
 */
export function countdownParts(dueAt: Date, now: Date): CountdownParts {
  const totalSeconds = Math.max(0, Math.ceil((dueAt.getTime() - now.getTime()) / 1000));
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    totalSeconds,
  };
}

/** "3d 04h 12m 09s". Days aren't padded; the other units always have 2 digits. */
export function formatCountdown(p: CountdownParts): string {
  return `${p.days}d ${pad2(p.hours)}h ${pad2(p.minutes)}m ${pad2(p.seconds)}s`;
}

/**
 * The countdown in words, for screen readers: "3 days left". Only the biggest
 * unit, rounded down, so it's never too hopeful and seldom changes.
 */
export function timeLeft(dueAt: Date, now: Date): string {
  if (isPastDue(dueAt, now)) return "time's up";
  const { days, hours, minutes } = countdownParts(dueAt, now);
  const [n, unit] = days ? [days, "day"] : hours ? [hours, "hour"] : [minutes, "minute"];
  return n === 0 ? "less than a minute left" : `${n} ${unit}${n === 1 ? "" : "s"} left`;
}

/** Deadline reached or passed: show "Time's up". */
export function isPastDue(dueAt: Date, now: Date): boolean {
  return now.getTime() >= dueAt.getTime();
}

/** Passed more than 24 h ago: hide from the board. */
export function isExpired(dueAt: Date, now: Date): boolean {
  return now.getTime() >= dueAt.getTime() + DAY_MS;
}

/** Still open but under 24 h left: the countdown turns red. */
export function isDueSoon(dueAt: Date, now: Date): boolean {
  const left = dueAt.getTime() - now.getTime();
  return left > 0 && left < DAY_MS;
}
