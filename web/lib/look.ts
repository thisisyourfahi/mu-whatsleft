import type { CardLook } from "./task";

export type Span = Pick<CardLook, "colSpan" | "rowSpan">;

/**
 * Every allowed card size (columns × rows). A 1-column card is at least
 * 3 rows tall so its title, date and countdown fit. 11 sizes in total.
 */
export const SPANS: readonly Span[] = [
  { colSpan: 1, rowSpan: 3 },
  { colSpan: 1, rowSpan: 4 },
  { colSpan: 1, rowSpan: 5 },
  { colSpan: 2, rowSpan: 2 },
  { colSpan: 2, rowSpan: 3 },
  { colSpan: 2, rowSpan: 4 },
  { colSpan: 2, rowSpan: 5 },
  { colSpan: 3, rowSpan: 2 },
  { colSpan: 3, rowSpan: 3 },
  { colSpan: 3, rowSpan: 4 },
  { colSpan: 3, rowSpan: 5 },
];

/**
 * How often each width comes up (checkpoint 1). Narrow cards are the most
 * likely: a 3-column card fills a phone's whole width, and too many of those
 * make the board look like a plain list.
 */
export const WIDTH_ODDS: Readonly<Record<Span["colSpan"], number>> = { 1: 0.45, 2: 0.35, 3: 0.2 };

/** How many recent tasks' sizes a new card must not repeat. */
export const AVOID_LAST = 3;

/** A source of random numbers in [0, 1). Defaults to Math.random; tests pass their own. */
export type Random = () => number;

const sameSpan = (a: Span, b: Span) => a.colSpan === b.colSpan && a.rowSpan === b.rowSpan;

/** Pick a width by WIDTH_ODDS, among the widths that still have an allowed size. */
function pickWidth(allowed: readonly Span[], random: Random): Span["colSpan"] {
  const widths = ([1, 2, 3] as const).filter((w) => allowed.some((s) => s.colSpan === w));
  const total = widths.reduce((sum, w) => sum + WIDTH_ODDS[w], 0);
  let r = random() * total;
  for (const w of widths) {
    r -= WIDTH_ODDS[w];
    if (r < 0) return w;
  }
  return widths[widths.length - 1]; // only reachable through rounding
}

/**
 * Pick a new card's look when a task is created (or re-rolled).
 *
 * - Size: first the width (WIDTH_ODDS), then a row count, each equally likely
 *   among that width's sizes. Never a size used by the thread's last 3 tasks.
 *   Pass `recent` in creation order (oldest first).
 * - Tilt: 1–2° either way, rounded to one decimal place.
 */
export function pickLook(recent: readonly Span[], random: Random = Math.random): CardLook {
  const avoid = recent.slice(-AVOID_LAST);
  const allowed = SPANS.filter((s) => !avoid.some((r) => sameSpan(r, s)));
  const width = pickWidth(allowed, random);
  const sizes = allowed.filter((s) => s.colSpan === width);
  const span = sizes[Math.floor(random() * sizes.length)];

  const magnitude = Math.round((1 + random()) * 10) / 10; // 1.0 … 2.0
  const tilt = random() < 0.5 ? -magnitude : magnitude;

  return { colSpan: span.colSpan, rowSpan: span.rowSpan, tilt };
}
