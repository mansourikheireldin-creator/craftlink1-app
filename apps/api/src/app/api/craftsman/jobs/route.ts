import { requireClerkUserId } from "@/lib/auth";
import { handler, json, preflight } from "@/lib/http";
import { listCraftsmanJobs, requireCraftsman } from "@/lib/jobs/craftsman-queries";
import { ensureUser } from "@/lib/users";

/** GET /api/craftsman/jobs: open requests matching the craftsman, plus jobs they made offers on (Phase 6). */
export const GET = handler("GET /api/craftsman/jobs", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const profileId = await requireCraftsman(user);
  return json(req, { jobs: await listCraftsmanJobs(profileId, user.id) });
});

export const OPTIONS = preflight;
