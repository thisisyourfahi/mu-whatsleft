import { describe, expect, it } from "vitest";
import { taskLabel } from "@/lib/task-label";
import {
  countdownParts,
  dhakaToUtc,
  formatCountdown,
  formatDay,
  formatDue,
  isDueSoon,
  isExpired,
  isPastDue,
  timeLeft,
  tonight,
  utcToDhaka,
} from "@/lib/time";

const utc = (iso: string) => new Date(iso);

describe("dhakaToUtc", () => {
  it("converts Bangladesh time to UTC (6 hours earlier)", () => {
    expect(dhakaToUtc("2026-12-21", "10:00").toISOString()).toBe("2026-12-21T04:00:00.000Z");
  });

  it("crosses back into the previous day in UTC", () => {
    expect(dhakaToUtc("2026-12-21", "05:59").toISOString()).toBe("2026-12-20T23:59:00.000Z");
  });

  it("handles the year boundary: 12:30 AM on 1 January", () => {
    expect(dhakaToUtc("2027-01-01", "00:30").toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });

  it("handles a month boundary: 3:00 AM on 1 March", () => {
    expect(dhakaToUtc("2027-03-01", "03:00").toISOString()).toBe("2027-02-28T21:00:00.000Z");
  });

  it("accepts 29 February only in leap years", () => {
    expect(dhakaToUtc("2028-02-29", "12:00").toISOString()).toBe("2028-02-29T06:00:00.000Z");
    expect(() => dhakaToUtc("2027-02-29", "12:00")).toThrow(/Invalid date/);
  });

  it.each([
    ["2026-02-30", "10:00"],
    ["2026-13-01", "10:00"],
    ["2026-00-10", "10:00"],
    ["2026-12-32", "10:00"],
    ["2026-2-3", "10:00"],
    ["21/12/2026", "10:00"],
  ])("rejects bad date %s", (date, time) => {
    expect(() => dhakaToUtc(date, time)).toThrow(/Invalid date/);
  });

  it.each(["24:00", "10:60", "9:00", "10:00 AM", ""])("rejects bad time %s", (time) => {
    expect(() => dhakaToUtc("2026-12-21", time)).toThrow(/Invalid time/);
  });
});

describe("utcToDhaka", () => {
  it("is the exact inverse of dhakaToUtc", () => {
    for (const [date, time] of [
      ["2026-12-21", "10:00"],
      ["2027-01-01", "00:30"],
      ["2026-12-31", "23:59"],
      ["2028-02-29", "05:00"],
    ]) {
      expect(utcToDhaka(dhakaToUtc(date, time))).toEqual({ date, time });
    }
  });
});

describe("formatDue", () => {
  it("formats like '21 December · 10:00 AM'", () => {
    expect(formatDue(dhakaToUtc("2026-12-21", "10:00"))).toBe("21 December · 10:00 AM");
  });

  it("shows Bangladesh time even when the UTC date differs", () => {
    // 1 Jan 00:30 in Dhaka is still 31 Dec in UTC
    expect(formatDue(utc("2026-12-31T18:30:00Z"))).toBe("1 January · 12:30 AM");
  });

  it("uses 12 PM for noon and 12 AM for midnight", () => {
    expect(formatDue(dhakaToUtc("2026-12-21", "12:00"))).toBe("21 December · 12:00 PM");
    expect(formatDue(dhakaToUtc("2026-12-21", "00:00"))).toBe("21 December · 12:00 AM");
  });

  it("handles late evening", () => {
    expect(formatDue(dhakaToUtc("2026-12-21", "23:59"))).toBe("21 December · 11:59 PM");
  });
});

describe("countdownParts + formatCountdown", () => {
  const due = dhakaToUtc("2026-12-21", "10:00");

  it("breaks time left into days, hours, minutes, seconds", () => {
    // 3d 4h 12m 9s before the deadline
    const now = new Date(due.getTime() - ((3 * 24 + 4) * 3600 + 12 * 60 + 9) * 1000);
    const p = countdownParts(due, now);
    expect(p).toMatchObject({ days: 3, hours: 4, minutes: 12, seconds: 9 });
    expect(formatCountdown(p)).toBe("3d 04h 12m 09s");
  });

  it("rounds partial seconds up, so the last second still shows 01s", () => {
    const now = new Date(due.getTime() - 400);
    expect(formatCountdown(countdownParts(due, now))).toBe("0d 00h 00m 01s");
  });

  it("is zero at and after the deadline", () => {
    expect(countdownParts(due, due).totalSeconds).toBe(0);
    const later = new Date(due.getTime() + 5 * 3600 * 1000);
    expect(formatCountdown(countdownParts(due, later))).toBe("0d 00h 00m 00s");
  });

  it("doesn't pad days", () => {
    const now = new Date(due.getTime() - 123 * 24 * 3600 * 1000);
    expect(formatCountdown(countdownParts(due, now))).toBe("123d 00h 00m 00s");
  });
});

describe("deadline states", () => {
  const due = dhakaToUtc("2026-12-21", "10:00");
  const at = (msFromDue: number) => new Date(due.getTime() + msFromDue);
  const H = 3600 * 1000;

  it("isPastDue flips exactly at the deadline", () => {
    expect(isPastDue(due, at(-1))).toBe(false);
    expect(isPastDue(due, at(0))).toBe(true);
  });

  it("isExpired flips exactly 24 h after the deadline", () => {
    expect(isExpired(due, at(24 * H - 1))).toBe(false);
    expect(isExpired(due, at(24 * H))).toBe(true);
  });

  it("isDueSoon is true only in the last 24 h before the deadline", () => {
    expect(isDueSoon(due, at(-24 * H))).toBe(false);
    expect(isDueSoon(due, at(-24 * H + 1))).toBe(true);
    expect(isDueSoon(due, at(-1))).toBe(true);
    expect(isDueSoon(due, at(0))).toBe(false);
  });
});

describe("timeLeft", () => {
  const due = dhakaToUtc("2026-12-21", "10:00");
  const left = (ms: number) => timeLeft(due, new Date(due.getTime() - ms));
  const [M, H, D] = [60_000, 3_600_000, 86_400_000];

  it.each([
    [3 * D + 23 * H, "3 days left"],
    [D, "1 day left"],
    [D - 1000, "23 hours left"],
    [H, "1 hour left"],
    [H - 1000, "59 minutes left"],
    [M, "1 minute left"],
    [M - 1000, "less than a minute left"],
    [0, "time's up"],
    [-H, "time's up"],
  ])("%i ms before the deadline: %s", (ms, text) => {
    expect(left(ms)).toBe(text);
  });
});

describe("taskLabel", () => {
  const exam = { title: "Final Exam", dueAt: dhakaToUtc("2026-12-21", "10:00") };

  it("says what the card shows", () => {
    expect(taskLabel(exam, "3 days left", false)).toBe("Final Exam, due 21 December, 10:00 AM, 3 days left, not done");
    expect(taskLabel(exam, "time's up", true)).toBe("Final Exam, due 21 December, 10:00 AM, time's up, done");
  });

  it("leaves out the time left before there's a clock", () => {
    expect(taskLabel(exam, null, false)).toBe("Final Exam, due 21 December, 10:00 AM, not done");
  });
});

describe("formatDay", () => {
  it("is the day in Bangladesh, with the year", () => {
    expect(formatDay(new Date("2026-12-31T17:59:59Z"))).toBe("31 December 2026");
    expect(formatDay(new Date("2026-12-31T18:00:00Z"))).toBe("1 January 2027");
  });
});

describe("tonight", () => {
  it("is 11:59 PM of the day it is in Bangladesh", () => {
    expect(formatDue(tonight(utc("2026-12-21T17:58:59Z")))).toBe("21 December · 11:59 PM");
    expect(formatDue(tonight(utc("2026-12-21T18:00:00Z")))).toBe("22 December · 11:59 PM");
  });
});
