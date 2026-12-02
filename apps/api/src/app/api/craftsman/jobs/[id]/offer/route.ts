import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { offers } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { getCraftsmanJob, requireCraftsman } from "@/lib/jobs/craftsman-queries";
import { validateOffer } from "@/lib/jobs/validation";
import { emit } from "@/lib/events";
import { ensureUser } from "@/lib/users";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ id: string }> };

async function context(req: Request, ctx: Ctx) {
  const user = await ensureUser(await requireClerkUserId(req));
  const profileId = await requireCraftsman(user);
  const { id } = await ctx.params;
  if (!UUID_PATTERN.test(id)) throw new ApiError(404, "not_found");
  const job = await getCraftsmanJob(id, profileId, user.id);
  if (!job) throw new ApiError(404, "not_found");
  return { user, profileId, job };
}

/**
 * PUT /api/craftsman/jobs/:id/offer  { priceDzd, message }
 * Sends the craftsman's offer, or updates it while it is still pending (a withdrawn offer can be
 * sent again). Only while the job is open and the client still takes offers.
 */
export const PUT = handler<Ctx>("PUT /api/craftsman/jobs/:id/offer", async (req, ctx) => {
  const { user, profileId, job } = await context(req, ctx);
  if (!job.acceptingOffers) throw new ApiError(409, "offers_closed");

  const result = validateOffer(await readJson(req));
  if (!result.ok) throw new ApiError(422, "validation_failed", result.errors);
  const { priceDzd, message } = result.value;

  const [saved] = await db
    .insert(offers)
    .values({ jobId: job.id, craftsmanProfileId: profileId, priceDzd, message })
    .onConflictDoUpdate({
      target: [offers.jobId, offers.craftsmanProfileId],
      set: { priceDzd, message, status: "pending", updatedAt: new Date() },
      // An accepted or declined offer is final.
      setWhere: inArray(offers.status, ["pending", "withdrawn"]),
    })
    .returning({ id: offers.id });
  if (!saved) throw new ApiError(409, "offer_final");
  await emit("craft/offer.sent", { offerId: saved.id });

  return json(req, { job: await getCraftsmanJob(job.id, profileId, user.id) });
});

/** DELETE /api/craftsman/jobs/:id/offer: withdraws a pending offer. */
export const DELETE = handler<Ctx>("DELETE /api/craftsman/jobs/:id/offer", async (req, ctx) => {
  const { user, profileId, job } = await context(req, ctx);

  const [withdrawn] = await db
    .update(offers)
    .set({ status: "withdrawn", updatedAt: new Date() })
    .where(and(eq(offers.jobId, job.id), eq(offers.craftsmanProfileId, profileId), eq(offers.status, "pending")))
    .returning({ id: offers.id });
  if (!withdrawn) throw new ApiError(409, "no_pending_offer");

  return json(req, { job: await getCraftsmanJob(job.id, profileId, user.id) });
});

export const OPTIONS = preflight;
