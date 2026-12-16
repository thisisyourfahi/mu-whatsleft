import { countView } from "@/lib/views";

/**
 * POST /api/views/<thread key> → { views }, the board's total including this
 * one. The page asks once each time it's opened, so link previews, prefetched
 * pages and live updates don't count.
 */
export async function POST(_request: Request, ctx: RouteContext<"/api/views/[threadKey]">) {
  const views = await countView((await ctx.params).threadKey);
  const headers = { "Cache-Control": "no-store" };
  return views === null
    ? Response.json({ error: "no such thread" }, { status: 404, headers })
    : Response.json({ views }, { headers });
}
