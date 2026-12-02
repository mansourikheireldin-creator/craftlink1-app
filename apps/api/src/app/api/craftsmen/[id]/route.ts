import { requireClerkUserId } from "@/lib/auth";
import { getCraftsman } from "@/lib/directory/queries";
import { ApiError, handler, json, preflight } from "@/lib/http";
import { ensureUser } from "@/lib/users";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET /api/craftsmen/:id — a public craftsman profile for signed-in users. */
type Ctx = { params: Promise<{ id: string }> };

export const GET = handler<Ctx>("GET /api/craftsmen/:id", async (req, ctx) => {
  const user = await ensureUser(await requireClerkUserId(req));

  const { id } = await ctx.params;
  // A malformed id can't exist; answer like any unknown profile.
  if (!UUID_PATTERN.test(id)) throw new ApiError(404, "not_found");

  const craftsman = await getCraftsman(id, user.id);
  if (!craftsman) throw new ApiError(404, "not_found");
  return json(req, { craftsman });
});

export const OPTIONS = preflight;
