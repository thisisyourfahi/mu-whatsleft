import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { saveTicks } from "@/lib/save-ticks";
import { MAX_ID_LENGTH } from "@/lib/ticks";

const ids = z.array(z.string().min(1).max(MAX_ID_LENGTH)).max(500);
const Body = z.object({ user: z.string(), ticked: ids, unticked: ids });

const answer = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * POST /api/ticks/<thread key> with { user, ticked, unticked } → { taskIds },
 * the signed-in person's ticks for that board after saving those changes.
 * With no changes it only reads.
 *
 * Whose ticks they are comes from the session. `user` is who the page thinks
 * is signed in, and is only compared: a tab left open while someone else
 * signed in must not put the first person's ticks in the second's account.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/ticks/[threadKey]">) {
  const me = await getCurrentUser();
  if (!me) return answer({ error: "signed out" }, 401);

  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return answer({ error: "bad request" }, 400);
  const { user, ...changes } = body.data;
  if (user !== me.id) return answer({ error: "someone else is signed in" }, 401);

  const taskIds = await saveTicks(me.id, (await ctx.params).threadKey, changes);
  return taskIds ? answer({ taskIds }) : answer({ error: "no such thread" }, 404);
}
