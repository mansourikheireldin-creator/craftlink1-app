import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { conversations, craftsmanProfiles, jobs } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { listConversations } from "@/lib/chat/queries";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { requireCraftsman } from "@/lib/jobs/craftsman-queries";
import { requireClient } from "@/lib/jobs/queries";
import { isBlocked } from "@/lib/blocks";
import { ensureUser } from "@/lib/users";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET /api/conversations: the active mode's conversations, newest activity first (Phase 7). */
export const GET = handler("GET /api/conversations", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  if (user.role === "craftsman") {
    const profileId = await requireCraftsman(user);
    return json(req, { conversations: await listConversations(user, "craftsman", profileId) });
  }
  await requireClient(user);
  return json(req, { conversations: await listConversations(user, "client", null) });
});

/**
 * POST /api/conversations  { craftsmanId, jobId? }
 * A client opens (or reopens) the chat with a craftsman, from a profile or an accepted offer.
 * One conversation per client and craftsman; jobId, when given, must be the client's own job.
 */
export const POST = handler("POST /api/conversations", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  await requireClient(user);
  const body = (await readJson(req)) as { craftsmanId?: unknown; jobId?: unknown } | null;
  const craftsmanId = typeof body?.craftsmanId === "string" ? body.craftsmanId : "";
  const jobId = typeof body?.jobId === "string" ? body.jobId : null;
  if (!UUID_PATTERN.test(craftsmanId) || (jobId !== null && !UUID_PATTERN.test(jobId))) {
    throw new ApiError(400, "invalid_body");
  }

  const [craftsman, job] = await Promise.all([
    db.query.craftsmanProfiles.findFirst({ where: eq(craftsmanProfiles.id, craftsmanId), columns: { userId: true } }),
    jobId
      ? db.query.jobs.findFirst({ where: and(eq(jobs.id, jobId), eq(jobs.clientUserId, user.id)), columns: { id: true } })
      : Promise.resolve(null),
  ]);
  if (!craftsman) throw new ApiError(404, "not_found");
  if (craftsman.userId === user.id) throw new ApiError(409, "own_profile");
  if (await isBlocked(user.id, craftsman.userId)) throw new ApiError(403, "blocked");
  if (jobId && !job) throw new ApiError(404, "job_not_found");

  const [conversation] = await db
    .insert(conversations)
    .values({ clientUserId: user.id, craftsmanProfileId: craftsmanId, jobId })
    .onConflictDoUpdate({
      target: [conversations.clientUserId, conversations.craftsmanProfileId],
      // Keep the earlier link unless a new job is given.
      set: { jobId: sql`coalesce(excluded.job_id, ${conversations.jobId})` },
    })
    .returning({ id: conversations.id });

  return json(req, { id: conversation!.id });
});

export const OPTIONS = preflight;
