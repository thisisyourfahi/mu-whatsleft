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
