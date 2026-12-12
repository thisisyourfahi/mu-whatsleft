import { describe, expect, it } from "vitest";
import { buildSlug, DEPARTMENTS, isValidSlug, parseSlug, SEMESTERS, threadTitle } from "@/lib/slug";

describe("parseSlug", () => {
  it("splits an address into its four parts", () => {
    expect(parseSlug("cse-60-a-3.3")).toEqual({
      department: "cse",
      batch: "60",
      section: "a",
      semester: "3.3",
    });
  });

  it("accepts every department and semester", () => {
    expect(DEPARTMENTS.map((d) => d.code)).toEqual(["cse", "swe", "eee", "ds", "bba", "law", "eng", "eco"]);
    expect(SEMESTERS).toEqual(["1.1", "1.2", "1.3", "2.1", "2.2", "2.3", "3.1", "3.2", "3.3", "4.1", "4.2", "4.3"]);
    for (const { code } of DEPARTMENTS) {
      for (const semester of SEMESTERS) expect(isValidSlug(`${code}-7-b-${semester}`)).toBe(true);
    }
  });

  it.each(["bba-1-a-1.1", "law-999-z-4.3", "ds-5-a-2.2"])("accepts %s", (slug) => {
    expect(isValidSlug(slug)).toBe(true);
  });

  it.each([
    ["our old address", "60a-3.3"],
    ["an unknown department", "abc-60-a-3.3"],
    ["a missing semester", "cse-60-a"],
    ["a missing section", "cse-60-3.3"],
    ["batch 0", "cse-0-a-3.3"],
    ["a leading zero", "cse-060-a-3.3"],
    ["a four-digit batch", "cse-1000-a-3.3"],
    ["a two-letter section", "cse-60-ab-3.3"],
    ["semester 3.4", "cse-60-a-3.4"],
    ["semester 5.1", "cse-60-a-5.1"],
    ["semester 33", "cse-60-a-33"],
    ["something extra", "cse-60-a-3.3-lab"],
    ["capitals (the page fixes these first)", "CSE-60-A-3.3"],
    ["spaces", "cse 60 a 3.3"],
    ["a line break", "cse-60-a-3.3\n"],
    ["nothing", ""],
  ])("refuses %s", (_label, slug) => {
    expect(isValidSlug(slug)).toBe(false);
  });

  it.each(["new", "admin", "demo", "archive", "api", "robots.txt", "favicon.ico"])(
    "can't clash with the site's own /%s",
    (page) => expect(isValidSlug(page)).toBe(false),
  );
});

describe("buildSlug", () => {
  const parts = { department: "cse", batch: "60", section: "a", semester: "3.3" };

  it("is the opposite of parseSlug", () => {
    expect(buildSlug(parts)).toBe("cse-60-a-3.3");
    expect(parseSlug(buildSlug(parts)!)).toEqual(parts);
  });

  it("forgives capitals and spaces around what was typed", () => {
    expect(buildSlug({ ...parts, batch: " 60 ", section: "A" })).toBe("cse-60-a-3.3");
  });

  it.each([
    { batch: "" },
    { batch: "sixty" },
    { section: "" },
    { section: "a-3.3-x" },
    { department: "" },
    { semester: "9.9" },
  ])("returns null for %o", (wrong) => {
    expect(buildSlug({ ...parts, ...wrong })).toBeNull();
  });
});

describe("threadTitle", () => {
  it("uses the title, or the address written out", () => {
    expect(threadTitle({ slug: "cse-60-a-3.3", title: "60A · 3.3" })).toBe("60A · 3.3");
    expect(threadTitle({ slug: "cse-60-a-3.3" })).toBe("CSE 60A · 3.3");
    expect(threadTitle({ slug: "bba-7-c-1.2", title: "   " })).toBe("BBA 7C · 1.2");
  });
});
