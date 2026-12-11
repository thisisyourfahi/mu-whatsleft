import { describe, expect, it } from "vitest";
import { AVOID_LAST, pickLook, SPANS, type Span } from "@/lib/look";

/** Small seeded random source (mulberry32), so results are repeatable. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

  it("picks every size about equally often", () => {
    const random = seeded(7);
    const counts = new Map<string, number>();
    const n = 22000;
    for (let i = 0; i < n; i++) {
      const k = key(pickLook([], random));
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    expect(counts.size).toBe(11);
    for (const c of counts.values()) {
      // expected 2000 each; allow ±10%
      expect(c).toBeGreaterThan(1800);
      expect(c).toBeLessThan(2200);
    }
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
