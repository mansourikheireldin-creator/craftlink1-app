import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { craftsmanProfiles, reviews } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { loadOfferForUser } from "@/lib/jobs/offer-access";
import { getMyJob } from "@/lib/jobs/queries";
import { reviewRefusal, validateReview } from "@/lib/jobs/rules";
import { ensureUser } from "@/lib/users";

type Ctx = { params: Promise<{ offerId: string }> };

/** Postgres unique_violation, possibly wrapped by Drizzle. */
function isUniqueViolation(err: unknown): boolean {
  for (let e: unknown = err; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: unknown }).code === "23505") return true;
  }
  return false;
}

/**
 * POST /api/offers/:offerId/review  { rating: 1–5, comment? }
 * The client reviews completed work once (Phase 8); the craftsman's rating totals update with it.
 */
export const POST = handler<Ctx>("POST /api/offers/:offerId/review", async (req, ctx) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const { offerId } = await ctx.params;
  const { offer, side } = await loadOfferForUser(offerId, user);
  if (side !== "client") throw new ApiError(403, "client_only");

  const existing = await db.query.reviews.findFirst({ where: eq(reviews.offerId, offer.id), columns: { id: true } });
  const refusal = reviewRefusal(offer, !!existing);
  if (refusal) throw new ApiError(409, refusal);

  const result = validateReview(await readJson(req));
  if (!result.ok) throw new ApiError(422, result.code);
  const { rating, comment } = result.value;

  try {
    // One transaction: a second review for the same offer fails the unique key and changes nothing.
    await db.batch([
      db.insert(reviews).values({
        offerId: offer.id,
        craftsmanProfileId: offer.craftsmanProfileId,
        clientUserId: user.id,
        rating,
        comment,
      }),
      db
        .update(craftsmanProfiles)
        .set({
          ratingSum: sql`${craftsmanProfiles.ratingSum} + ${rating}`,
          ratingCount: sql`${craftsmanProfiles.ratingCount} + 1`,
        })
        .where(eq(craftsmanProfiles.id, offer.craftsmanProfileId)),
    ]);
  } catch (err) {
    if (isUniqueViolation(err)) throw new ApiError(409, "already_reviewed");
    throw err;
  }

  return json(req, { job: await getMyJob(offer.jobId, user.id) }, 201);
});

export const OPTIONS = preflight;
