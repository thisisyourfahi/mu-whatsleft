import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/ticks/[threadKey]/route";

const { user, collections } = vi.hoisted(() => {
  const collection = () => ({ findOne: vi.fn(), findOneAndUpdate: vi.fn() });
  return {
    user: vi.fn(),
    collections: { ticks: collection(), threads: collection(), archives: collection() },
  };
});
vi.mock("@/lib/auth", () => ({ getCurrentUser: user }));
vi.mock("@/lib/db", () => ({
  getDb: () => ({ collection: (name: keyof typeof collections) => collections[name] }),
}));

const { ticks, threads, archives } = collections;
const KEY = new ObjectId().toHexString();

const post = async (body: unknown, threadKey = KEY) => {
  const response = await POST(
    new Request(`http://localhost/api/ticks/${threadKey}`, {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ threadKey }) },
  );
  return { status: response.status, body: await response.json(), headers: response.headers };
};
const nothing = { user: "me", ticked: [], unticked: [] };

beforeEach(() => {
  user.mockReset().mockResolvedValue({ id: "me", name: "Me", email: "me@example.com" });
  for (const c of Object.values(collections)) {
    c.findOne.mockReset().mockResolvedValue(null);
    c.findOneAndUpdate.mockReset();
  }
});

const expectNoDatabase = () => {
  for (const c of Object.values(collections)) {
    expect(c.findOne).not.toHaveBeenCalled();
    expect(c.findOneAndUpdate).not.toHaveBeenCalled();
  }
};

describe("POST /api/ticks/<thread>", () => {
  it("refuses when signed out, without touching the database", async () => {
    user.mockResolvedValue(null);
    expect((await post(nothing)).status).toBe(401);
    expectNoDatabase();
  });

  it("refuses when the page thinks someone else is signed in", async () => {
    expect((await post({ ...nothing, user: "rahim", ticked: ["t1"] })).status).toBe(401);
    expectNoDatabase();
  });

  it.each([
    "not json",
    {},
    { ...nothing, ticked: "t1" },
    { ...nothing, ticked: [""] },
    { ...nothing, ticked: ["x".repeat(65)] },
    { ...nothing, unticked: [{ $ne: null }] },
    { ...nothing, ticked: Array(501).fill("t") },
  ])("refuses a request our page would never send (%#)", async (body) => {
    expect((await post(body)).status).toBe(400);
    expectNoDatabase();
  });

  it("only reads when nothing changed, and only this person's ticks", async () => {
    ticks.findOne.mockResolvedValue({ taskIds: ["t1"] });
    const { status, body, headers } = await post(nothing);
    expect([status, body]).toEqual([200, { taskIds: ["t1"] }]);
    expect(headers.get("cache-control")).toBe("no-store");
    expect(ticks.findOne.mock.calls[0][0]).toEqual({ userId: "me", threadKey: KEY });
    expect(ticks.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it("starts with no ticks", async () => {
    expect((await post(nothing)).body).toEqual({ taskIds: [] });
  });

  it("saves under the signed-in person, and returns the whole list", async () => {
    threads.findOne.mockResolvedValue({ tasks: [{ id: "t1" }, { id: "t2" }] });
    ticks.findOneAndUpdate.mockResolvedValue({ taskIds: ["t1", "t2"] });
    const { body } = await post({ ...nothing, ticked: ["t2"] });
    expect(body).toEqual({ taskIds: ["t1", "t2"] });
    const [filter, , options] = ticks.findOneAndUpdate.mock.calls[0];
    expect(filter).toEqual({ userId: "me", threadKey: KEY });
    expect(options).toMatchObject({ upsert: true, returnDocument: "after" });
  });

  it("works on an archived board too", async () => {
    archives.findOne.mockResolvedValue({ tasks: [{ id: "t1" }] });
    ticks.findOneAndUpdate.mockResolvedValue({ taskIds: ["t1"] });
    expect((await post({ ...nothing, ticked: ["t1"] })).status).toBe(200);
  });

  it("saves nothing for a thread that doesn't exist", async () => {
    expect((await post({ ...nothing, ticked: ["t1"] })).status).toBe(404);
    expect((await post({ ...nothing, ticked: ["t1"] }, "demo")).status).toBe(404);
    expect(ticks.findOneAndUpdate).not.toHaveBeenCalled();
  });
});
