import { describe, expect, it } from "vitest";
import { MAX_LABEL_LENGTH, splitLinks, type Link } from "@/lib/links";

const linkIn = (text: string) => splitLinks(text).find((part): part is Link => typeof part !== "string");

describe("splitLinks", () => {
  it("leaves text without links alone", () => {
    expect(splitLinks("Chapters 4–6.\nBring a calculator.")).toEqual(["Chapters 4–6.\nBring a calculator."]);
    expect(splitLinks("")).toEqual([]);
  });

  it("keeps the text around links", () => {
    expect(splitLinks("Form: https://a.com/x\nthen www.b.com!")).toEqual([
      "Form: ",
      { href: "https://a.com/x", label: "a.com/x" },
      "\nthen ",
      { href: "https://www.b.com/", label: "b.com" },
      "!",
    ]);
  });

  it.each([
    ["a full stop", "See https://a.com/x.", "https://a.com/x"],
    ["brackets", "(see https://a.com/x).", "https://a.com/x"],
    ["a Bangla full stop", "দেখো https://a.com/x।", "https://a.com/x"],
    ["quotes", 'Open "https://a.com/x"', "https://a.com/x"],
  ])("leaves out %s after a link", (_, text, href) => {
    expect(linkIn(text)?.href).toBe(href);
  });

  it("keeps brackets that belong to the link", () => {
    expect(linkIn("https://en.wikipedia.org/wiki/Heap_(data)")?.href).toBe("https://en.wikipedia.org/wiki/Heap_(data)");
  });

  it.each(["javascript:alert(1)", "data:text/html,hi", "ftp://a.com", "https://", "www.", "http://localhost:3000", "me@www"])(
    "doesn't make a link of %s",
    (text) => {
      expect(splitLinks(text)).toEqual([text]);
    },
  );
});

describe("a link's label", () => {
  it("is cut when it's long, after the site", () => {
    const label = linkIn("https://drive.google.com/file/d/1aBcD3fGhIjKlMnO/view?usp=sharing")?.label;
    expect(label).toBe("drive.google.com/file/d/1aB…");
    expect(label).toHaveLength(MAX_LABEL_LENGTH);
  });

  it("always has the whole site name, so a link can't hide where it goes", () => {
    expect(linkIn("https://google.com@evil.com/login")?.label).toBe("evil.com/login");
    expect(linkIn("https://accounts.google.com.sign-in.evil.com/login")?.label).toBe(
      "accounts.google.com.sign-in.evil.com…",
    );
  });

  it("shows lookalike letters for what they are", () => {
    expect(linkIn("https://gооgle.com")?.label).toMatch(/^xn--/); // Cyrillic "о"
  });
});
