import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight } from "@/lib/http";
import { getCraftsmanJob, requireCraftsman } from "@/lib/jobs/craftsman-queries";
import { ensureUser } from "@/lib/users";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ id: string }> };

/** GET /api/craftsman/jobs/:id: one request the craftsman may see (a match, or one they offered on). */
export const GET = handler<Ctx>("GET /api/craftsman/jobs/:id", async (req, ctx) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const profileId = await requireCraftsman(user);
  const { id } = await ctx.params;
  if (!UUID_PATTERN.test(id)) throw new ApiError(404, "not_found");

  const job = await getCraftsmanJob(id, profileId, user.id);
  if (!job) throw new ApiError(404, "not_found");
  return json(req, { job });
});

export const OPTIONS = preflight;
