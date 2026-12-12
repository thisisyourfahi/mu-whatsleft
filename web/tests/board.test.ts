import { describe, expect, it } from "vitest";
import { countLeft, leftNote, pastTasks, visibleTasks } from "@/lib/board";
import { seededRandom } from "@/lib/random";

const now = new Date("2026-12-21T04:00:00Z");
const H = 3600 * 1000;
const at = (hoursFromNow: number) => new Date(now.getTime() + hoursFromNow * H);

const tasks = [
  { id: "later", dueAt: at(48) },
  { id: "soon", dueAt: at(2) },
  { id: "times-up", dueAt: at(-1) }, // passed 1 h ago: still shown
  { id: "expired", dueAt: at(-25) }, // passed > 24 h ago: hidden
  { id: "b-same", dueAt: at(10) },
  { id: "a-same", dueAt: at(10) },
];

describe("visibleTasks", () => {
  it("sorts by deadline and hides tasks more than 24 h past due", () => {
    expect(visibleTasks(tasks, now).map((t) => t.id)).toEqual([
      "times-up",
      "soon",
      "a-same",
      "b-same",
      "later",
    ]);
  });

  it("shows a task right up to 24 h after its deadline", () => {
    const edge = [{ id: "edge", dueAt: new Date(now.getTime() - 24 * H + 1) }];
    expect(visibleTasks(edge, now)).toHaveLength(1);
    const gone = [{ id: "gone", dueAt: new Date(now.getTime() - 24 * H) }];
    expect(visibleTasks(gone, now)).toHaveLength(0);
  });

  it("doesn't filter by time before there's a clock (server)", () => {
    expect(visibleTasks(tasks, null)).toHaveLength(tasks.length);
  });

  it("doesn't change the list it was given", () => {
    const copy = [...tasks];
    visibleTasks(tasks, now);
    expect(tasks).toEqual(copy);
  });
});

describe("pastTasks", () => {
  const older = { id: "older", dueAt: at(-300) };

  it("lists what the board hides, latest first", () => {
    expect(pastTasks(tasks, [older], now).map((t) => t.id)).toEqual(["expired", "older"]);
  });

  it("shares every task with the board: none missing, none twice", () => {
    const shown = visibleTasks(tasks, now).map((t) => t.id);
    const hidden = pastTasks(tasks, [older], now).map((t) => t.id);
    expect([...shown, ...hidden].sort()).toEqual([...tasks.map((t) => t.id), "older"].sort());
  });

  it("trusts the board when a task was just given a new date", () => {
    const postponed = { id: "older", dueAt: at(50) };
    expect(pastTasks([postponed], [older], now)).toEqual([]);
  });

  it("lists nothing before there's a clock (server)", () => {
    expect(pastTasks(tasks, [older], null)).toEqual([]);
  });
});

describe("countLeft", () => {
  const shown = visibleTasks(tasks, now); // 5 tasks

  it("counts everything when nothing is ticked, including Time's up", () => {
    expect(countLeft(shown, new Set())).toBe(5);
  });

  it("doesn't count ticked tasks", () => {
    expect(countLeft(shown, new Set(["soon", "times-up"]))).toBe(3);
  });

  it("ignores ticks for tasks that aren't shown", () => {
    expect(countLeft(shown, new Set(["expired", "not-a-task"]))).toBe(5);
  });
});

describe("leftNote", () => {
  it("counts, until nothing is left", () => {
    expect(leftNote(3)).toBe("3 left");
    expect(leftNote(0)).toBe("Nothing left. Go sleep.");
  });

  it("doesn't send anyone to sleep over a board without its first task", () => {
    expect(leftNote(0, true)).toBe("0 left");
  });
});

describe("seededRandom", () => {
  it("gives the same sequence for the same seed, in [0, 1)", () => {
    const a = seededRandom(2026);
    const b = seededRandom(2026);
    const seqA = Array.from({ length: 100 }, a);
    expect(Array.from({ length: 100 }, b)).toEqual(seqA);
    for (const x of seqA) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it("gives a different sequence for a different seed", () => {
    expect(seededRandom(1)()).not.toBe(seededRandom(2)());
  });
});
