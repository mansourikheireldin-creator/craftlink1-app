import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight } from "@/lib/http";
import { getMyJob, requireClient } from "@/lib/jobs/queries";
import { ensureUser } from "@/lib/users";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ id: string }> };

/** GET /api/jobs/:id: the client's own job with its offers (Phase 6). */
export const GET = handler<Ctx>("GET /api/jobs/:id", async (req, ctx) => {
  const user = await ensureUser(await requireClerkUserId(req));
  await requireClient(user);
  const { id } = await ctx.params;
  if (!UUID_PATTERN.test(id)) throw new ApiError(404, "not_found");

  const job = await getMyJob(id, user.id);
  if (!job) throw new ApiError(404, "not_found");
  return json(req, { job });
});

export const OPTIONS = preflight;
