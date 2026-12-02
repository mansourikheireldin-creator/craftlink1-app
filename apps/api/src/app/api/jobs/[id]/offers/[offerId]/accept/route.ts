import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { jobs, offers } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { getMyJob, requireClient } from "@/lib/jobs/queries";
import { acceptRefusal } from "@/lib/jobs/rules";
import { emit } from "@/lib/events";
import { ensureUser } from "@/lib/users";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ id: string; offerId: string }> };

/**
 * POST /api/jobs/:id/offers/:offerId/accept  { closeOthers: boolean }
 * The client accepts a pending offer; the job moves to in_progress. With closeOthers the job
 * stops taking offers and the other pending offers are declined; otherwise more craftsmen can
 * still be accepted.
 */
export const POST = handler<Ctx>("POST /api/jobs/:id/offers/:offerId/accept", async (req, ctx) => {
  const user = await ensureUser(await requireClerkUserId(req));
  await requireClient(user);
  const { id, offerId } = await ctx.params;
  if (!UUID_PATTERN.test(id) || !UUID_PATTERN.test(offerId)) throw new ApiError(404, "not_found");

  const body = (await readJson(req)) as { closeOthers?: unknown } | null;
  if (typeof body?.closeOthers !== "boolean") throw new ApiError(400, "close_others_required");
  const closeOthers = body.closeOthers;

  const [job, offer] = await Promise.all([
    db.query.jobs.findFirst({ where: and(eq(jobs.id, id), eq(jobs.clientUserId, user.id)), columns: { status: true } }),
    db.query.offers.findFirst({ where: and(eq(offers.id, offerId), eq(offers.jobId, id)), columns: { status: true } }),
  ]);
  if (!job || !offer) throw new ApiError(404, "not_found");
  const refusal = acceptRefusal(job, offer);
  if (refusal) throw new ApiError(409, refusal);

  const now = new Date();
  // neon-http runs a batch as one transaction.
  await db.batch([
    db
      .update(offers)
      .set({ status: "accepted", acceptedAt: now, updatedAt: now })
      .where(and(eq(offers.id, offerId), eq(offers.status, "pending"))),
    db
      .update(jobs)
      .set({ status: "in_progress", ...(closeOthers ? { offersClosed: true } : {}), updatedAt: now })
      .where(eq(jobs.id, id)),
    ...(closeOthers
      ? [
          db
            .update(offers)
            .set({ status: "declined", updatedAt: now })
            .where(and(eq(offers.jobId, id), eq(offers.status, "pending"), ne(offers.id, offerId))),
        ]
      : []),
  ]);

  await emit("craft/offer.accepted", { offerId });
  return json(req, { job: await getMyJob(id, user.id) });
});

export const OPTIONS = preflight;
