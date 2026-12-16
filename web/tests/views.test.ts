import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/views/[threadKey]/route";

const { collections } = vi.hoisted(() => ({
  collections: { threads: { findOneAndUpdate: vi.fn() }, archives: { findOneAndUpdate: vi.fn() } },
}));
vi.mock("@/lib/db", () => ({
  getDb: () => ({ collection: (name: keyof typeof collections) => collections[name] }),
}));

const { threads, archives } = collections;
const _id = new ObjectId();

const open = async (threadKey = _id.toHexString()) => {
  const response = await POST(new Request(`http://localhost/api/views/${threadKey}`, { method: "POST" }), {
    params: Promise.resolve({ threadKey }),
  });
  return { status: response.status, body: await response.json() };
};

beforeEach(() => {
  threads.findOneAndUpdate.mockReset().mockResolvedValue(null);
  archives.findOneAndUpdate.mockReset().mockResolvedValue(null);
});

describe("POST /api/views/<thread>", () => {
  it("adds one and returns the total, without making open boards reload", async () => {
    threads.findOneAndUpdate.mockResolvedValue({ _id, views: 8 });
    expect(await open()).toEqual({ status: 200, body: { views: 8 } });
    const [filter, change] = threads.findOneAndUpdate.mock.calls[0];
    expect(filter).toEqual({ _id });
    expect(change).toEqual({ $inc: { views: 1 } }); // no `version`
    expect(archives.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it("goes on counting once the board is archived", async () => {
    archives.findOneAndUpdate.mockResolvedValue({ _id, views: 42 });
    expect((await open()).body).toEqual({ views: 42 });
  });

  it("says so when there's no such board, and never makes one", async () => {
    expect((await open()).status).toBe(404);
    expect(threads.findOneAndUpdate.mock.calls[0][2]).not.toHaveProperty("upsert");
  });

  it("ignores a key that isn't one", async () => {
    expect((await open("cse-60-a-3.3")).status).toBe(404);
    expect(threads.findOneAndUpdate).not.toHaveBeenCalled();
  });
});
