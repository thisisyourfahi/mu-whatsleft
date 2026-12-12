import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACTIVE_MS, createPoller, IDLE_AFTER_MS, IDLE_MS, type Poller } from "@/lib/poller";

describe("createPoller", () => {
  const check = vi.fn<() => Promise<void>>();
  let poller: Poller;
  const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  /** How many checks `action` causes, plus those in the `ms` after it. */
  const checksDuring = async (ms: number, action = () => {}) => {
    const before = check.mock.calls.length;
    action();
    await pass(ms);
    return check.mock.calls.length - before;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    check.mockReset().mockResolvedValue();
    poller = createPoller(check);
  });
  afterEach(() => {
    poller.stop();
    vi.useRealTimers();
  });

  it("does nothing until the page is visible, then checks at once and every 5 s", async () => {
    expect(await checksDuring(60_000)).toBe(0);
    expect(await checksDuring(0, () => poller.setVisible(true))).toBe(1);
    expect(await checksDuring(ACTIVE_MS - 1)).toBe(0);
    expect(await checksDuring(1)).toBe(1);
    expect(await checksDuring(60_000)).toBe(12);
  });

  it("stops while the tab is hidden and checks at once when it's back", async () => {
    poller.setVisible(true);
    await pass(0);
    poller.setVisible(false);
    expect(await checksDuring(10 * 60_000)).toBe(0);
    expect(await checksDuring(0, () => poller.setVisible(true))).toBe(1);
    expect(await checksDuring(ACTIVE_MS)).toBe(1); // back to 5 s, not idle
  });

  it("slows to once a minute after 5 minutes without activity", async () => {
    poller.setVisible(true);
    await pass(IDLE_AFTER_MS);
    expect(await checksDuring(10 * IDLE_MS)).toBe(10);
  });

  it("checks at once and speeds up again at the next activity", async () => {
    poller.setVisible(true);
    await pass(IDLE_AFTER_MS + 10_000);
    expect(await checksDuring(0, () => poller.activity())).toBe(1);
    expect(await checksDuring(ACTIVE_MS)).toBe(1);
  });

  it("stays at 5 s while someone keeps using the page, without extra checks", async () => {
    poller.setVisible(true);
    await pass(0);
    const before = check.mock.calls.length;
    for (let i = 0; i < 600; i++) {
      poller.activity(); // e.g. scrolling, once a second for 10 minutes
      await pass(1000);
    }
    expect(check.mock.calls.length - before).toBe(120);
  });

  it("keeps trying after a failed check", async () => {
    check.mockRejectedValue(new Error("offline"));
    poller.setVisible(true);
    await pass(0);
    expect(await checksDuring(3 * ACTIVE_MS)).toBe(3);
  });

  it("never runs two checks at once, even when the server is slow", async () => {
    let finish = () => {};
    check.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    // still waiting for the first after 30 s
    expect(await checksDuring(30_000, () => poller.setVisible(true))).toBe(1);
    const switchTabs = () => {
      poller.setVisible(false);
      poller.setVisible(true);
    };
    expect(await checksDuring(0, switchTabs)).toBe(0);
    finish();
    await pass(0);
    expect(await checksDuring(ACTIVE_MS)).toBe(1);
  });

  it("is silent after stop, even if a check was still running", async () => {
    let finish = () => {};
    check.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    poller.setVisible(true);
    poller.stop();
    finish();
    expect(await checksDuring(60_000)).toBe(0);
  });
});
