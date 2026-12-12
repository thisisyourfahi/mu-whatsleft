import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Reads the real colors from globals.css, so changing one there to something
// unreadable fails here. 4.5:1 is the WCAG AA minimum for normal-size text.
// (Ticked cards are faded on purpose and not covered.)

const css = readFileSync(fileURLToPath(new URL("../app/globals.css", import.meta.url)), "utf8");
const MIN_CONTRAST = 4.5;

type Rgb = [number, number, number];

/** The color of a token like "--ink", following var(--other) references. */
function token(name: string): Rgb {
  const value = new RegExp(`${name}:\\s*([^;]+);`).exec(css)?.[1].trim();
  if (!value) throw new Error(`${name} not found in globals.css`);
  const ref = /^var\((--[\w-]+)\)$/.exec(value);
  if (ref) return token(ref[1]);
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (!hex) throw new Error(`${name} is not a #rrggbb color: ${value}`);
  return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)) as Rgb;
}

/** The opacity set in a CSS rule, e.g. ".card-due". */
function opacityOf(selector: string): number {
  const body = new RegExp(`\\n\\${selector} \\{([^}]*)\\}`).exec(css)?.[1];
  const value = body && /opacity:\s*([\d.]+);/.exec(body)?.[1];
  if (!value) throw new Error(`no opacity in ${selector}`);
  return Number(value);
}

const blend = (fg: Rgb, bg: Rgb, alpha: number) =>
  fg.map((c, i) => c * alpha + bg[i] * (1 - alpha)) as Rgb;

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("contrast helper", () => {
  it("matches the known extremes", () => {
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 1);
    expect(contrast([90, 90, 90], [90, 90, 90])).toBe(1);
  });
});

describe.each([
  "--type-assignment",
  "--type-quiz",
  "--type-ct",
  "--type-project",
  "--type-exam",
  "--type-none",
  "--past-due",
])("card color %s", (name) => {
  const bg = token(name);
  const ink = token("--ink");

  it("title and countdown text is readable", () => {
    expect(contrast(ink, bg)).toBeGreaterThanOrEqual(MIN_CONTRAST);
  });

  it("red countdown / stamp is readable", () => {
    expect(contrast(token("--danger"), bg)).toBeGreaterThanOrEqual(MIN_CONTRAST);
  });

  it.each([".card-due", ".card-back-meta"])("lighter %s text is readable", (selector) => {
    const color = blend(ink, bg, opacityOf(selector));
    expect(contrast(color, bg)).toBeGreaterThanOrEqual(MIN_CONTRAST);
  });
});
