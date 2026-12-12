import { describe, expect, it } from "vitest";
import { AVOID_LAST, pickLook, SPANS, WIDTH_ODDS, type Span } from "@/lib/look";
import { seededRandom as seeded } from "@/lib/random";

const key = (s: Span) => `${s.colSpan}x${s.rowSpan}`;

describe("SPANS", () => {
  it("has the 11 allowed sizes and no duplicates", () => {
    expect(SPANS).toHaveLength(11);
    expect(new Set(SPANS.map(key)).size).toBe(11);
  });

  it("keeps every size within 1–3 columns × 2–5 rows, and 1-column cards ≥ 3 rows", () => {
    for (const s of SPANS) {
      expect(s.colSpan).toBeGreaterThanOrEqual(1);
      expect(s.colSpan).toBeLessThanOrEqual(3);
      expect(s.rowSpan).toBeGreaterThanOrEqual(2);
      expect(s.rowSpan).toBeLessThanOrEqual(5);
      if (s.colSpan === 1) expect(s.rowSpan).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("pickLook", () => {
  it("always returns an allowed size and a tilt of 1–2° either way (one decimal)", () => {
    const random = seeded(1);
    for (let i = 0; i < 2000; i++) {
      const look = pickLook([], random);
      expect(SPANS.map(key)).toContain(key(look));
      expect(Math.abs(look.tilt)).toBeGreaterThanOrEqual(1);
      expect(Math.abs(look.tilt)).toBeLessThanOrEqual(2);
      expect(Math.round(look.tilt * 10) / 10).toBe(look.tilt);
    }
  });

  it("never repeats a size used by the last 3 tasks, building a long thread", () => {
    const random = seeded(42);
    const thread: Span[] = [];
    for (let i = 0; i < 500; i++) {
      const look = pickLook(thread, random);
      const lastThree = thread.slice(-AVOID_LAST).map(key);
      expect(lastThree).not.toContain(key(look));
      thread.push(look);
    }
  });

  it("only avoids the last 3: an older size can come back", () => {
    const thread: Span[] = [
      { colSpan: 1, rowSpan: 3 }, // 4th from last: allowed again
      { colSpan: 2, rowSpan: 2 },
      { colSpan: 2, rowSpan: 3 },
      { colSpan: 3, rowSpan: 2 },
    ];
    // random() = 0 picks the first allowed size, which is 1×3
    const look = pickLook(thread, () => 0);
    expect(key(look)).toBe("1x3");
  });

  it("has width odds that add up to 100%", () => {
    expect(WIDTH_ODDS[1] + WIDTH_ODDS[2] + WIDTH_ODDS[3]).toBeCloseTo(1);
  });

  it("picks widths by the odds, and rows evenly within a width", () => {
    const random = seeded(7);
    const counts = new Map<string, number>();
    const n = 40000;
    for (let i = 0; i < n; i++) {
      const k = key(pickLook([], random));
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    expect(counts.size).toBe(11);
    for (const s of SPANS) {
      const sizesOfThisWidth = SPANS.filter((o) => o.colSpan === s.colSpan).length;
      const expected = (n * WIDTH_ODDS[s.colSpan]) / sizesOfThisWidth;
      const ratio = counts.get(key(s))! / expected;
      expect(ratio, key(s)).toBeGreaterThan(0.9);
      expect(ratio, key(s)).toBeLessThan(1.1);
    }
  });

  it("stays close to the odds in a real thread, where the last 3 sizes are skipped", () => {
    const random = seeded(11);
    const thread: Span[] = [];
    for (let i = 0; i < 20000; i++) thread.push(pickLook(thread.slice(-AVOID_LAST), random));
    for (const w of [1, 2, 3] as const) {
      const share = thread.filter((s) => s.colSpan === w).length / thread.length;
      expect(Math.abs(share - WIDTH_ODDS[w]), `${w} columns: ${share}`).toBeLessThan(0.03);
    }
  });

  it("picks another width when every 1-column size was just used", () => {
    const recent: Span[] = [
      { colSpan: 1, rowSpan: 3 },
      { colSpan: 1, rowSpan: 4 },
      { colSpan: 1, rowSpan: 5 },
    ];
    const random = seeded(3);
    for (let i = 0; i < 500; i++) expect(pickLook(recent, random).colSpan).not.toBe(1);
  });

  it("tilts both ways about equally often", () => {
    const random = seeded(9);
    let left = 0;
    for (let i = 0; i < 4000; i++) if (pickLook([], random).tilt < 0) left++;
    expect(left).toBeGreaterThan(1800);
    expect(left).toBeLessThan(2200);
  });

  it("handles the edge values of the random source", () => {
    // all draws 0: first size, smallest tilt, tilted left
    expect(pickLook([], () => 0)).toEqual({ colSpan: 1, rowSpan: 3, tilt: -1 });
    // all draws just under 1: last size, largest tilt, tilted right
    const high = pickLook([], () => 0.999999);
    expect(key(high)).toBe("3x5");
    expect(high.tilt).toBe(2);
  });
});
