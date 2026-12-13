import { describe, expect, it } from "vitest";
import { changedFields, checkNewTask, checkTaskChanges, fieldsOf } from "@/lib/task-fields";
import { TASK_TYPES } from "@/lib/task";

const NOW = new Date("2026-12-12T06:00:00Z");
const GOOD = {
  title: "CT 2",
  date: "2026-12-15",
  time: "10:00",
  course: "CSE 333",
  type: "ct",
  description: "Chapters 4–6.",
};
const errorsFor = (wrong: object) => {
  const checked = checkNewTask({ ...GOOD, ...wrong }, NOW);
  return checked.ok ? {} : checked.errors;
};

describe("a new task", () => {
  it("is ready to save, with its deadline in UTC", () => {
    expect(checkNewTask(GOOD, NOW)).toEqual({
      ok: true,
      values: {
        title: "CT 2",
        dueAt: new Date("2026-12-15T04:00:00Z"), // 10:00 AM in Bangladesh
        course: "CSE 333",
        type: "ct",
        description: "Chapters 4–6.",
      },
    });
  });

  it("needs only a name, date and time, and stores nothing for the rest", () => {
    const checked = checkNewTask({ title: "Viva", date: "2026-12-15", time: "10:00", course: " " }, NOW);
    expect(checked).toEqual({
      ok: true,
      values: { title: "Viva", dueAt: new Date("2026-12-15T04:00:00Z") },
    });
  });

  it.each([undefined, null, "text", [], {}, { title: 5, date: {}, time: null }])(
    "asks for exactly those three when they're missing (%#)",
    (sent) => {
      const checked = checkNewTask(sent, NOW);
      expect(!checked.ok && Object.keys(checked.errors).sort()).toEqual(["date", "time", "title"]);
    },
  );

  it("tidies spaces, but keeps the description's lines", () => {
    const checked = checkNewTask(
      { ...GOOD, title: "  CT \n 2 ", course: " CSE  333 ", description: "\n one\r\ntwo\n\n three \n" },
      NOW,
    );
    expect(checked.ok && checked.values).toMatchObject({
      title: "CT 2",
      course: "CSE 333",
      description: "one\ntwo\n\n three",
    });
  });

  it("names every wrong field, and only those", () => {
    expect(Object.keys(errorsFor({ title: "   " }))).toEqual(["title"]);
    expect(Object.keys(errorsFor({ date: "2026-02-30" }))).toEqual(["date"]);
    expect(Object.keys(errorsFor({ date: "15/12/2026" }))).toEqual(["date"]);
    expect(Object.keys(errorsFor({ time: "25:00" }))).toEqual(["time"]);
    expect(Object.keys(errorsFor({ type: "party" }))).toEqual(["type"]);
    expect(Object.keys(errorsFor({ title: "", time: "", type: "x" })).sort()).toEqual(["time", "title", "type"]);
  });

  it("counts letters, not bytes, and stops right after the limit", () => {
    expect(errorsFor({ title: "😀".repeat(80), course: "x".repeat(30), description: "😀".repeat(500) })).toEqual({});
    expect(
      Object.keys(errorsFor({ title: "x".repeat(81), course: "x".repeat(31), description: "x".repeat(501) })).sort(),
    ).toEqual(["course", "description", "title"]);
  });

  it("accepts every type the form offers", () => {
    for (const type of TASK_TYPES) expect(errorsFor({ type })).toEqual({});
  });

  it("allows a deadline that has passed, but not a mistyped year", () => {
    expect(errorsFor({ date: "2026-12-01" })).toEqual({});
    expect(errorsFor({ date: "2027-12-01" })).toEqual({});
    expect(errorsFor({ date: "2062-12-15" }).date).toMatch(/year/);
  });
});

describe("what the form sends for a change", () => {
  const before = fieldsOf({
    id: "t1",
    title: "CT 2",
    dueAt: new Date("2026-12-15T04:00:00Z"),
    type: "ct",
    look: { colSpan: 1, rowSpan: 3, tilt: 1 },
  });

  it("starts from the saved task, in Bangladesh time", () => {
    expect(before).toEqual({ ...GOOD, course: "", description: "" });
  });

  it("is only what changed, with the date and time together", () => {
    expect(changedFields(before, before)).toEqual({});
    expect(changedFields(before, { ...before, type: "", course: "CSE 1" })).toEqual({ type: "", course: "CSE 1" });
    expect(changedFields(before, { ...before, time: "11:00" })).toEqual({ date: "2026-12-15", time: "11:00" });
  });
});

describe("changing a task", () => {
  it("touches only what was sent", () => {
    expect(checkTaskChanges({ title: "CT 3" }, NOW)).toEqual({ ok: true, values: { title: "CT 3" } });
    expect(checkTaskChanges({}, NOW)).toEqual({ ok: true, values: {} });
  });

  it("can empty the optional fields, but not the name", () => {
    expect(checkTaskChanges({ course: "", type: "", description: " " }, NOW)).toEqual({
      ok: true,
      values: { course: null, type: null, description: null },
    });
    expect(checkTaskChanges({ title: "" }, NOW).ok).toBe(false);
  });

  it("needs the date and time together", () => {
    expect(checkTaskChanges({ time: "11:00" }, NOW)).toEqual({ ok: false, errors: { date: "Choose a date." } });
    expect(checkTaskChanges({ date: "2026-12-16", time: "11:00" }, NOW)).toEqual({
      ok: true,
      values: { dueAt: new Date("2026-12-16T05:00:00Z") },
    });
  });

  it("ignores fields that aren't part of the form", () => {
    const sent = { title: "CT 3", id: "x", look: {}, createdBy: "y", "tasks.$.id": "z", dueAt: "2020" };
    expect(checkTaskChanges(sent, NOW)).toEqual({ ok: true, values: { title: "CT 3" } });
  });
});
