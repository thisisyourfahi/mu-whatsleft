import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nowStore } from "@/components/useNow";

const { subscribe, getSnapshot, getServerSnapshot } = nowStore;

describe("shared clock (useNow store)", () => {
  const unsubscribers: Array<() => void> = [];
  const sub = (listener: () => void = () => {}) => {
    const off = subscribe(listener);
    unsubscribers.push(off);
    return off;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    // 300 ms past a whole second
    vi.setSystemTime(new Date("2026-12-21T04:00:00.300Z"));
  });

  afterEach(() => {
    while (unsubscribers.length) unsubscribers.pop()!();
    vi.useRealTimers();
  });

  it("is null on the server, so countdowns render only in the browser", () => {
    expect(getServerSnapshot()).toBeNull();
  });

  it("ticks on the next whole second, then every second", () => {
    const listener = vi.fn();
    sub(listener);

    vi.advanceTimersByTime(699);
    expect(listener).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1); // 04:00:01.000
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getSnapshot().toISOString()).toBe("2026-12-21T04:00:01.000Z");

    vi.advanceTimersByTime(1000); // 04:00:02.000
    expect(listener).toHaveBeenCalledTimes(2);
    expect(getSnapshot().toISOString()).toBe("2026-12-21T04:00:02.000Z");
  });

  it("reports the intended second even if the timer fires a little early", () => {
    sub();
    // Pretend the clock is 2 ms ahead of where the timer thinks it is, so the
    // tick lands at 04:00:00.998 instead of 04:00:01.000.
    vi.setSystemTime(new Date("2026-12-21T04:00:00.298Z"));
    vi.advanceTimersByTime(700);
    expect(getSnapshot().toISOString()).toBe("2026-12-21T04:00:01.000Z");

    // And the next tick is the next second, not a duplicate 2 ms later.
    vi.advanceTimersByTime(2);
    expect(getSnapshot().toISOString()).toBe("2026-12-21T04:00:01.000Z");
    vi.advanceTimersByTime(1000);
    expect(getSnapshot().toISOString()).toBe("2026-12-21T04:00:02.000Z");
  });

  it("catches up to the real time when a tick is very late (background tab)", () => {
    sub();
    // The tick was meant for 04:00:01, but the browser throttled it and the
    // clock is a minute further on when it finally fires (04:01:01.000).
    vi.setSystemTime(new Date("2026-12-21T04:01:00.300Z"));
    vi.advanceTimersByTime(700);
    expect(getSnapshot().toISOString()).toBe("2026-12-21T04:01:01.000Z"); // not 04:00:01
    vi.advanceTimersByTime(1000);
    expect(getSnapshot().toISOString()).toBe("2026-12-21T04:01:02.000Z");
  });

  it("runs one timer no matter how many countdowns subscribe", () => {
    const a = vi.fn();
    const b = vi.fn();
    const c = vi.fn();
    sub(a);
    sub(b);
    sub(c);
    expect(vi.getTimerCount()).toBe(1);

    vi.advanceTimersByTime(700);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
    expect(c).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(1);
  });

  it("stops completely when the last countdown goes away", () => {
    const offA = sub();
    const offB = sub();
    offA();
    expect(vi.getTimerCount()).toBe(1); // one still listening
    offB();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("returns the same object between ticks (React requires a stable snapshot)", () => {
    sub();
    const first = getSnapshot();
    vi.advanceTimersByTime(500); // still before the next tick
    expect(getSnapshot()).toBe(first);
  });

  it("gives a fresh time when read again after being idle", () => {
    const off = sub();
    off();
    vi.setSystemTime(new Date("2026-12-21T05:30:00.000Z")); // 1.5 h later, nothing ticking
    expect(getSnapshot().toISOString()).toBe("2026-12-21T05:30:00.000Z");
    expect(getSnapshot()).toBe(getSnapshot()); // and stays stable
  });

  it("starts ticking again for a new countdown after stopping", () => {
    const off = sub();
    off();
    const listener = vi.fn();
    sub(listener);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(700);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
