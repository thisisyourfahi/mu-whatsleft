import { describe, expect, it } from "vitest";
import { checkEmail, checkTitle, isAddressOf, MAX_EMAIL_LENGTH } from "@/lib/settings-fields";

describe("checkTitle", () => {
  it("tidies spaces and allows an empty title", () => {
    expect(checkTitle("  CSE   60A ")).toEqual({ ok: true, value: "CSE 60A" });
    expect(checkTitle("   ")).toEqual({ ok: true, value: "" });
  });
  it("counts characters as people see them", () => {
    expect(checkTitle("📌".repeat(40)).ok).toBe(true);
    expect(checkTitle("x".repeat(41)).ok).toBe(false);
  });
  it("treats anything that isn't text as empty", () => {
    expect(checkTitle({ $gt: "" })).toEqual({ ok: true, value: "" });
  });
});

describe("checkEmail", () => {
  it.each([
    ["  Rahim.Uddin@Gmail.com ", "rahim.uddin@gmail.com"],
    ["221-115-001@student.metrouni.edu.bd", "221-115-001@student.metrouni.edu.bd"],
    ["a+b@x.co", "a+b@x.co"],
  ])("accepts %s", (typed, value) => expect(checkEmail(typed)).toEqual({ ok: true, value }));

  it.each([
    "",
    "rahim",
    "rahim@gmail",
    "rahim@gmail.",
    "@gmail.com",
    "a b@gmail.com",
    "a@gmail.com, b@gmail.com",
    "Rahim <rahim@gmail.com>",
    `${"x".repeat(MAX_EMAIL_LENGTH)}@gmail.com`,
    null,
    { $ne: "" },
    ["a@gmail.com"],
  ])("refuses %j", (typed) => expect(checkEmail(typed).ok).toBe(false));
});

describe("isAddressOf", () => {
  it("wants this board's whole address, but isn't fussy about capitals", () => {
    for (const typed of ["cse-60-a-3.3", " CSE-60-A-3.3 ", "/cse-60-a-3.3"]) {
      expect(isAddressOf("cse-60-a-3.3", typed)).toBe(true);
    }
    for (const typed of ["", "cse-60-a", "cse-60-b-3.3", null, undefined, { $ne: "" }]) {
      expect(isAddressOf("cse-60-a-3.3", typed)).toBe(false);
    }
  });
});
