import { isValidSlug } from "@/lib/slug";
import { getThreadVersion } from "@/lib/threads";

/**
 * GET /api/threads/cse-60-a-3.3/version → { key, version }, or null if there's no
 * thread at this address (any more). Never cached: open boards ask every few
 * seconds whether they're still up to date.
 *
 * "No thread" is a normal answer, not a 404: the board needs to tell it apart
 * from a failed request, and browsers log every 404 as an error.
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/threads/[slug]/version">) {
  const { slug } = await ctx.params;
  const current = isValidSlug(slug) ? await getThreadVersion(slug) : null;
  return Response.json(current, { headers: { "Cache-Control": "no-store" } });
}
