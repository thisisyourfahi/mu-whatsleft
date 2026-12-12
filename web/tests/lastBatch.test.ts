import { afterEach, describe, expect, it, vi } from "vitest";
import { fieldsFrom, readLastBatch, saveLastBatch } from "@/lib/last-batch";

const NOTHING = { department: "", batch: "", section: "", semester: "" };
const CSE = { department: "cse", batch: "60", section: "A", semester: "3.3" };

/** A browser whose storage holds `saved`, or refuses to work at all. */
function browser(saved?: string | "blocked") {
  const data = new Map<string, string>(
    saved && saved !== "blocked" ? [["mu-whatsleft:last-batch", saved]] : [],
  );
  const check = () => {
    if (saved === "blocked") throw new Error("storage is blocked");
  };
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => (check(), data.get(key) ?? null),
      setItem: (key: string, value: string) => (check(), void data.set(key, value)),
    },
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("remembering the last batch", () => {
  it("fills in the same fields next time", () => {
    browser();
    expect(fieldsFrom(readLastBatch())).toEqual(NOTHING);
    saveLastBatch({ ...CSE, section: "a", batch: " 60 " });
    expect(fieldsFrom(readLastBatch())).toEqual(CSE);
  });

  it("doesn't save something that isn't a valid batch", () => {
    browser("cse-60-a-3.3");
    saveLastBatch({ ...CSE, semester: "9.9" });
    expect(fieldsFrom(readLastBatch())).toEqual(CSE);
  });

  it.each(["60a-3.3", "{}", "<script>", "cse-60-a-9.9"])("ignores a damaged value: %s", (saved) => {
    browser(saved);
    expect(fieldsFrom(readLastBatch())).toEqual(NOTHING);
  });

  it("still works when storage is blocked", () => {
    browser("blocked");
    expect(() => saveLastBatch(CSE)).not.toThrow();
    expect(readLastBatch()).toBe("");
  });
});
