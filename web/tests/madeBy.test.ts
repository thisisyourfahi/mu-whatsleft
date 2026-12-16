import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { firstName } from "@/lib/first-name";
import { getMadeBy } from "@/lib/made-by";

const { collections } = vi.hoisted(() => ({
  collections: { threads: { findOne: vi.fn() }, archives: { findOne: vi.fn() }, user: { find: vi.fn() } },
}));
vi.mock("@/lib/db", () => ({
  getDb: () => ({ collection: (name: keyof typeof collections) => collections[name] }),
}));

describe("firstName", () => {
  it.each([
    ["Karim Uddin", "Karim"],
    ["  Karim  ", "Karim"],
    ["Md. Karim Uddin", "Karim"],
    ["MD Karim", "Karim"],
    ["Mst. Nusrat Jahan", "Nusrat"],
    ["S. M. Karim", "Karim"],
    ["S.M. Karim", "Karim"],
    ["S.M Karim", "Karim"],
    ["Mostafa Kamal", "Mostafa"],
    ["মোঃ করিম উদ্দিন", "করিম"],
    ["Md.", "Md."],
    ["221-115-001 Karim", "Karim"],
  ])("%s → %s", (full, first) => expect(firstName(full)).toBe(first));

  it("never shows an email address, and cuts what isn't a name", () => {
    expect(firstName("karim@example.com")).toBeNull();
    expect(firstName("a".repeat(500))).toHaveLength(24);
    for (const nothing of ["", "  ", "...", undefined, null, 5]) expect(firstName(nothing)).toBeNull();
  });
});

describe("getMadeBy", () => {
  const { threads, archives, user } = collections;
  const key = new ObjectId().toHexString();
  const person = (name: string, email: string, emailVerified = true) => ({ _id: new ObjectId(), name, email, emailVerified });
  const creator = person("Karim Secret", "karim@example.com");
  const nusrat = person("Nusrat Secret", "nusrat@example.com");
  const rahim = person("Rahim Secret", "rahim@example.com");
  const board = { ownerId: creator._id.toHexString(), editorEmails: [rahim.email, "invited@example.com", nusrat.email] };
  const found = (...people: object[]) => user.find.mockReturnValue({ toArray: async () => people });

  beforeEach(() => {
    threads.findOne.mockReset().mockResolvedValue(board);
    archives.findOne.mockReset().mockResolvedValue(null);
    user.find.mockReset();
    found(nusrat, creator, rahim);
  });

  it("gives first names only, editors in the order they were invited", async () => {
    // "invited" never signed in, so there's no name for them.
    expect(await getMadeBy(key)).toEqual({ creator: "Karim", editors: ["Rahim", "Nusrat"] });
  });

  it("works for an archive", async () => {
    threads.findOne.mockResolvedValue(null);
    archives.findOne.mockResolvedValue({ ...board, editorEmails: [] });
    expect(await getMadeBy(key)).toEqual({ creator: "Karim", editors: [] });
  });

  it("leaves out an editor whose address Google hasn't verified", async () => {
    found(creator, person("Fake Rahim", rahim.email, false));
    expect((await getMadeBy(key))?.editors).toEqual([]);
  });

  it("is null without a creator to name, a board, or a real key", async () => {
    found(rahim);
    expect(await getMadeBy(key)).toBeNull();
    threads.findOne.mockResolvedValue(null);
    expect(await getMadeBy(key)).toBeNull();
    expect(await getMadeBy("nope")).toBeNull();
  });
});
