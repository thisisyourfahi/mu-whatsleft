import { describe, expect, it } from "vitest";
import { isValidSlug, threadTitle } from "@/lib/slug";

describe("isValidSlug", () => {
  it.each(["60a", "60a-3.3", "cse-58b", "7b", "a".repeat(32)])("allows %s", (slug) => {
    expect(isValidSlug(slug)).toBe(true);
  });

  it.each([
    ["one character", "6"],
    ["33 characters", "a".repeat(33)],
    ["capitals (the page redirects these first)", "60A"],
    ["a leading dot", ".60a"],
    ["a leading dash", "-60a"],
    ["an encoded space", "60a%203.3"],
    ["a slash", "60a/3.3"],
    ["an underscore", "60a_3"],
    ["a line break", "60a\n"],
    ["nothing", ""],
  ])("refuses %s", (_label, slug) => {
    expect(isValidSlug(slug)).toBe(false);
  });

  it.each(["admin", "new", "demo", "api", "archive", "robots.txt"])(
    "refuses /%s, which the site needs",
    (slug) => {
      expect(isValidSlug(slug)).toBe(false);
    },
  );
});

describe("threadTitle", () => {
  it("uses the title, or the address in capitals", () => {
    expect(threadTitle({ slug: "60a-3.3", title: "60A · 3.3" })).toBe("60A · 3.3");
    expect(threadTitle({ slug: "60a-3.3" })).toBe("60A-3.3");
    expect(threadTitle({ slug: "60a-3.3", title: "   " })).toBe("60A-3.3");
  });
});
