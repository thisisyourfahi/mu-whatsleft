import { describe, expect, it } from "vitest";
import { securityHeaders } from "@/lib/security-headers";

const policy = (dev: boolean) =>
  securityHeaders(dev).find((h) => h.key === "Content-Security-Policy")!.value;

describe("Content-Security-Policy", () => {
  it("never allows another site", () => {
    expect(policy(false)).not.toMatch(/https?:|\*|ws:/);
  });

  it("allows code made from text only while developing", () => {
    expect(policy(false)).not.toContain("unsafe-eval");
    expect(policy(true)).toContain("unsafe-eval");
  });

  it("is one line, as a header must be", () => {
    expect(policy(false)).not.toContain("\n");
  });
});
