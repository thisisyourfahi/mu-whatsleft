import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Action, Role } from "@/lib/permissions";

const thread = { ownerId: "creator-id", editorEmails: ["editor@example.com"] };
const person = (id: string, email = `${id}@example.com`, emailVerified = true) => ({
  id,
  email,
  emailVerified,
});

// Settings are read once and remembered, so each test loads the file afresh.
const load = async (admins = "boss@example.com") => {
  vi.resetModules();
  vi.stubEnv("ADMIN_EMAILS", admins);
  return import("@/lib/permissions");
};
let p: Awaited<ReturnType<typeof load>>;

beforeEach(async () => {
  p = await load();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("what each role may do", () => {
  const ROLES: Role[] = ["visitor", "signed-in", "editor", "creator", "admin"];
  // The table in docs/BUILD_PLAN.md, written out again on purpose: a change
  // to the rules has to be made in both places.
  const TABLE: Record<Action, string> = {
    //               visitor, signed-in, editor, creator, admin
    createThread: "  -        yes        yes     yes      yes",
    editTasks: "     -        -          yes     yes      yes",
    changeSettings: "-        -          yes     yes      yes",
    archiveThread: " -        -          -       yes      yes",
    deleteThread: "  -        -          -       yes      yes",
    reportThread: "  yes      yes        yes     yes      -",
    useAdminPage: "  -        -          -       -        yes",
  };
  const cases = Object.entries(TABLE).flatMap(([action, row]) =>
    row
      .trim()
      .split(/\s+/)
      .map((cell, i) => ({ role: ROLES[i], action: action as Action, allowed: cell === "yes" })),
  );

  it("covers every role and action", () => {
    expect(cases).toHaveLength(ROLES.length * 7);
  });

  it.each(cases)("$role, $action: $allowed", ({ role, action, allowed }) => {
    expect(p.can(role, action)).toBe(allowed);
  });
});

describe("whose role is what", () => {
  it("tells visitors, signed-in people, editors, the creator and admins apart", () => {
    expect(p.roleFor(thread, null)).toBe("visitor");
    expect(p.roleFor(thread, person("stranger"))).toBe("signed-in");
    expect(p.roleFor(thread, person("any", "editor@example.com"))).toBe("editor");
    expect(p.roleFor(thread, person("creator-id"))).toBe("creator");
    expect(p.roleFor(thread, person("any", "boss@example.com"))).toBe("admin");
  });

  it("gives someone with several roles the highest", () => {
    const both = { ownerId: "x", editorEmails: ["x@example.com", "boss@example.com"] };
    expect(p.roleFor(both, person("x"))).toBe("creator");
    expect(p.roleFor(both, person("x", "boss@example.com"))).toBe("admin");
  });

  it("ignores capitals in an address, but nothing else", () => {
    expect(p.roleFor(thread, person("any", "Editor@Example.com"))).toBe("editor");
    expect(p.roleFor(thread, person("any", "an-editor@example.com"))).toBe("signed-in");
    expect(p.roleFor(thread, person("any", "editor@example.com.evil.com"))).toBe("signed-in");
  });

  it("works without a thread, e.g. for the admin page", () => {
    expect(p.roleFor(null, null)).toBe("visitor");
    expect(p.roleFor(null, person("creator-id"))).toBe("signed-in");
    expect(p.roleFor(null, person("any", "boss@example.com"))).toBe("admin");
  });
});

describe("an address Google hasn't verified", () => {
  it("makes nobody an editor or admin", () => {
    expect(p.roleFor(thread, person("any", "editor@example.com", false))).toBe("signed-in");
    expect(p.roleFor(thread, person("any", "boss@example.com", false))).toBe("signed-in");
  });

  it("doesn't take away someone's own thread, which goes by account", () => {
    expect(p.roleFor(thread, person("creator-id", "x@example.com", false))).toBe("creator");
  });
});

describe("the admin list", () => {
  it.each(["", "  "])("nobody is an admin when it's empty (%j), without complaints", async (admins) => {
    const log = vi.spyOn(console, "error");
    p = await load(admins);
    expect(p.roleFor(thread, person("any", "boss@example.com"))).toBe("signed-in");
    expect(p.roleFor(thread, person("any", ""))).toBe("signed-in");
    expect(log).not.toHaveBeenCalled();
  });

  it("nobody is an admin when it has a mistake; other roles still work and the log says so", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    p = await load("boss@example.com, oops");
    expect(p.roleFor(thread, person("any", "boss@example.com"))).toBe("signed-in");
    expect(p.roleFor(thread, person("creator-id"))).toBe("creator");
    expect(log).toHaveBeenCalled();
  });
});
