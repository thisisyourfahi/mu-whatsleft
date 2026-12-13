import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { createTapClassifier, DOUBLE_TAP_MS, SECOND_TAP_MS } from "@/components/useTapOrDoubleTap";

describe("tap vs double-tap", () => {
  let onTap: Mock<() => void>;
  let onDoubleTap: Mock<() => void>;
  let c: ReturnType<typeof createTapClassifier>;

  beforeEach(() => {
    vi.useFakeTimers();
    onTap = vi.fn<() => void>();
    onDoubleTap = vi.fn<() => void>();
    c = createTapClassifier({ onTap, onDoubleTap });
  });

  afterEach(() => {
    c.cancel();
    vi.useRealTimers();
  });

  it("waits 300 ms by default", () => {
    expect(DOUBLE_TAP_MS).toBe(300);
  });

  it("a single tap flips only after the wait", () => {
    c.tap();
    vi.advanceTimersByTime(299);
    expect(onTap).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(onDoubleTap).not.toHaveBeenCalled();
  });

  it("two quick taps tick right away and never flip", () => {
    c.tap();
    vi.advanceTimersByTime(120);
    c.tap();
    expect(onDoubleTap).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(onTap).not.toHaveBeenCalled();
  });

  it("a second tap just inside the window still counts as double", () => {
    c.tap();
    vi.advanceTimersByTime(299);
    c.tap();
    expect(onDoubleTap).toHaveBeenCalledTimes(1);
    expect(onTap).not.toHaveBeenCalled();
  });

  it("a second finger that comes down in time may lift later", () => {
    c.press();
    c.tap();
    vi.advanceTimersByTime(290);
    c.press();
    vi.advanceTimersByTime(150);
    c.tap();
    expect(onDoubleTap).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(onTap).not.toHaveBeenCalled();
  });

  it("a second finger that swipes away leaves a single tap", () => {
    c.press();
    c.tap();
    vi.advanceTimersByTime(100);
    c.press();
    vi.advanceTimersByTime(SECOND_TAP_MS);
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(onDoubleTap).not.toHaveBeenCalled();
  });

  it("a finger coming down does nothing by itself", () => {
    c.press();
    vi.advanceTimersByTime(1000);
    expect(onTap).not.toHaveBeenCalled();
  });

  it("two slow taps are two single taps", () => {
    c.tap();
    vi.advanceTimersByTime(300);
    c.tap();
    vi.advanceTimersByTime(300);
    expect(onTap).toHaveBeenCalledTimes(2);
    expect(onDoubleTap).not.toHaveBeenCalled();
  });

  it("a third quick tap starts a new single tap", () => {
    c.tap();
    c.tap(); // double
    c.tap(); // new pending single
    expect(onDoubleTap).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(300);
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it("cancel drops a pending single tap", () => {
    c.tap();
    c.cancel();
    vi.advanceTimersByTime(1000);
    expect(onTap).not.toHaveBeenCalled();
  });

  it("uses a custom wait when given one", () => {
    const tap = vi.fn<() => void>();
    const custom = createTapClassifier({ onTap: tap, onDoubleTap: vi.fn<() => void>(), delay: 400 });
    custom.tap();
    vi.advanceTimersByTime(399);
    expect(tap).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(tap).toHaveBeenCalledTimes(1);
  });
});
