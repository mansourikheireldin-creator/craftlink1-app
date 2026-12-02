import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { jobs, offers } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight } from "@/lib/http";
import { getCraftsmanJob, requireCraftsman } from "@/lib/jobs/craftsman-queries";
import { loadOfferForUser } from "@/lib/jobs/offer-access";
import { getMyJob } from "@/lib/jobs/queries";
import { doneAction } from "@/lib/jobs/rules";
import { emit } from "@/lib/events";
import { ensureUser } from "@/lib/users";

type Ctx = { params: Promise<{ offerId: string }> };

/**
 * POST /api/offers/:offerId/done
 * Either side marks accepted work as done; the other side confirms (Phase 8). When every accepted
 * offer of the job is confirmed, the job becomes completed and stops taking offers.
 */
export const POST = handler<Ctx>("POST /api/offers/:offerId/done", async (req, ctx) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const { offerId } = await ctx.params;
  const { offer, side } = await loadOfferForUser(offerId, user);

  const action = doneAction(offer, side);
  if (typeof action === "object") throw new ApiError(409, action.refusal);

  const now = new Date();
  if (action === "request") {
    await db
      .update(offers)
      .set({ doneRequestedBy: side, doneRequestedAt: now, updatedAt: now })
      .where(and(eq(offers.id, offer.id), isNull(offers.doneRequestedBy)));
  } else if (action === "confirm") {
    const openAccepted = sql`exists (select 1 from ${offers} where ${offers.jobId} = ${offer.jobId} and ${offers.status} = 'accepted' and ${offers.completedAt} is null)`;
    // neon-http runs a batch as one transaction; each statement sees the previous ones.
    await db.batch([
      db.update(offers).set({ completedAt: now, updatedAt: now }).where(and(eq(offers.id, offer.id), isNull(offers.completedAt))),
      db
        .update(jobs)
        .set({ status: "completed", offersClosed: true, updatedAt: now })
        .where(and(eq(jobs.id, offer.jobId), eq(jobs.status, "in_progress"), sql`not ${openAccepted}`)),
      db
        .update(offers)
        .set({ status: "declined", updatedAt: now })
        .where(
          and(
            eq(offers.jobId, offer.jobId),
            eq(offers.status, "pending"),
            sql`exists (select 1 from ${jobs} where ${jobs.id} = ${offer.jobId} and ${jobs.status} = 'completed')`,
          ),
        ),
    ]);
    await emit("craft/offer.completed", { offerId: offer.id });
  }

  if (side === "client") return json(req, { job: await getMyJob(offer.jobId, user.id) });
  const profileId = await requireCraftsman(user);
  return json(req, { job: await getCraftsmanJob(offer.jobId, profileId, user.id) });
});

export const OPTIONS = preflight;
