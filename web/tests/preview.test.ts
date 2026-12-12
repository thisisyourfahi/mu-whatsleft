import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { headingSize, PREVIEW_COLORS, previewTitle } from "@/lib/preview";
import { previewImage } from "@/lib/preview-image";
import { MAX_TITLE_LENGTH } from "@/lib/settings-fields";

const slug = "cse-60-a-3.3";

describe("previewTitle", () => {
  it.each(["60A · 3.3", "Finals — we’re nearly there…", "Sección Ñ (2026)"])("keeps %s", (title) => {
    expect(previewTitle({ title, slug })).toBe(title);
  });

  it.each([
    ["no title", undefined],
    ["a Bangla title", "ষাট ব্যাচ"],
    ["a title with an emoji", "60A 🎓"],
  ])("uses the address for %s", (_, title) => {
    expect(previewTitle({ title, slug })).toBe("CSE 60A · 3.3");
  });
});

describe("headingSize", () => {
  it("shrinks as names get longer", () => {
    const sizes = [1, 14, 15, 26, 27, MAX_TITLE_LENGTH].map((n) => headingSize("x".repeat(n)));
    expect(sizes).toEqual([112, 112, 92, 92, 76, 76]);
  });
});

describe("previewImage", () => {
  it("uses the site's colors", () => {
    const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
    expect(css).toContain(`--paper: ${PREVIEW_COLORS.paper};`);
    expect(css).toContain(`--ink: ${PREVIEW_COLORS.ink};`);
  });

  it("draws a picture small enough for WhatsApp, even for the longest title", async () => {
    const res = await previewImage({ heading: "W".repeat(MAX_TITLE_LENGTH), line: "See what’s left", siteName: true });
    expect(res.headers.get("Content-Type")).toBe("image/jpeg");
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xff, 0xd8, 0xff]); // how every JPEG starts
    expect(bytes.length).toBeGreaterThan(50_000);
    expect(bytes.length).toBeLessThan(300_000);
  });
});
