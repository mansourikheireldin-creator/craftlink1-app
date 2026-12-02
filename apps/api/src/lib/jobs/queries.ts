import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  clientProfiles,
  communes,
  crafts,
  craftsmanCrafts,
  craftsmanProfiles,
  jobPhotos,
  jobs,
  offers,
  reviews,
  type User,
} from "@/db/schema";
import { ApiError } from "@/lib/http";

/** Job routes for clients: the active mode must be client, with a finished client profile. */
export async function requireClient(user: User): Promise<void> {
  if (user.role !== "client") throw new ApiError(409, "client_mode_required");
  const profile = await db.query.clientProfiles.findFirst({
    where: eq(clientProfiles.userId, user.id),
    columns: { onboardingCompletedAt: true },
  });
  if (!profile?.onboardingCompletedAt) throw new ApiError(409, "onboarding_incomplete");
}

/** One row of the client's "طلباتي" list. */
export type MyJob = {
  id: string;
  status: (typeof jobs.$inferSelect)["status"];
  urgency: (typeof jobs.$inferSelect)["urgency"];
  description: string;
  craft: { slug: string; nameAr: string };
  commune: { slug: string; nameAr: string };
  /** Offers still in play (pending or accepted). */
  offersCount: number;
  /** First photo, if any. */
  photoPath: string | null;
  createdAt: string;
};

/** An offer on the client's job, with who sent it. */
export type JobOffer = {
  id: string;
  priceDzd: number;
  message: string;
  status: (typeof offers.$inferSelect)["status"];
  createdAt: string;
  /** Phase 8: who marked the work done first, and when the other side confirmed. */
  doneRequestedBy: "client" | "craftsman" | null;
  completedAt: string | null;
  review: { rating: number; comment: string | null } | null;
  craftsman: {
    id: string;
    firstName: string;
    lastName: string;
    photoPath: string | null;
    craftAr: string | null;
    availableNow: boolean;
  };
};

export type MyJobDetail = MyJob & { photos: string[]; offersClosed: boolean; offers: JobOffer[] };

/** The client's own job with its live offers (pending and accepted), accepted first; null if not theirs. */
export async function getMyJob(jobId: string, userId: string): Promise<MyJobDetail | null> {
  const [job] = (await listMyJobsWhere(and(eq(jobs.id, jobId), eq(jobs.clientUserId, userId)))).slice(0, 1);
  if (!job) return null;

  const [meta, photos, offerRows] = await Promise.all([
    db.query.jobs.findFirst({ where: eq(jobs.id, jobId), columns: { offersClosed: true } }),
    db.select({ path: jobPhotos.filePath }).from(jobPhotos).where(eq(jobPhotos.jobId, jobId)).orderBy(asc(jobPhotos.position)),
    db
      .select({
        id: offers.id,
        priceDzd: offers.priceDzd,
        message: offers.message,
        status: offers.status,
        createdAt: offers.createdAt,
        doneRequestedBy: offers.doneRequestedBy,
        completedAt: offers.completedAt,
        reviewRating: reviews.rating,
        reviewComment: reviews.comment,
        craftsmanId: craftsmanProfiles.id,
        firstName: craftsmanProfiles.firstName,
        lastName: craftsmanProfiles.lastName,
        photoPath: craftsmanProfiles.photoPath,
        availableNow: craftsmanProfiles.availableNow,
        craftAr: sql<string | null>`(select ${crafts.nameAr} from ${craftsmanCrafts} join ${crafts} on ${crafts.slug} = ${craftsmanCrafts.craftSlug} where ${craftsmanCrafts.profileId} = ${craftsmanProfiles.id} and ${craftsmanCrafts.isPrimary} limit 1)`,
      })
      .from(offers)
      .innerJoin(craftsmanProfiles, eq(craftsmanProfiles.id, offers.craftsmanProfileId))
      .leftJoin(reviews, eq(reviews.offerId, offers.id))
      .where(and(eq(offers.jobId, jobId), inArray(offers.status, ["pending", "accepted"])))
      .orderBy(sql`${offers.status} = 'accepted' desc`, asc(offers.createdAt)),
  ]);

  return {
    ...job,
    photos: photos.map((p) => p.path),
    offersClosed: meta?.offersClosed ?? false,
    offers: offerRows.map((o) => ({
      id: o.id,
      priceDzd: o.priceDzd,
      message: o.message,
      status: o.status,
      createdAt: o.createdAt.toISOString(),
      doneRequestedBy: o.doneRequestedBy,
      completedAt: o.completedAt?.toISOString() ?? null,
      review: o.reviewRating !== null ? { rating: o.reviewRating, comment: o.reviewComment } : null,
      craftsman: {
        id: o.craftsmanId,
        firstName: o.firstName,
        lastName: o.lastName,
        photoPath: o.photoPath,
        craftAr: o.craftAr,
        availableNow: o.availableNow,
      },
    })),
  };
}

export async function listMyJobs(userId: string): Promise<MyJob[]> {
  return listMyJobsWhere(eq(jobs.clientUserId, userId));
}

async function listMyJobsWhere(where: SQL | undefined): Promise<MyJob[]> {
  const rows = await db
    .select({
      id: jobs.id,
      status: jobs.status,
      urgency: jobs.urgency,
      description: jobs.description,
      createdAt: jobs.createdAt,
      craftSlug: crafts.slug,
      craftAr: crafts.nameAr,
      communeSlug: communes.slug,
      communeAr: communes.nameAr,
      offersCount: sql<number>`(select count(*)::int from ${offers} where ${offers.jobId} = ${jobs.id} and ${offers.status} in ('pending', 'accepted'))`,
      photoPath: sql<string | null>`(select ${jobPhotos.filePath} from ${jobPhotos} where ${jobPhotos.jobId} = ${jobs.id} order by ${jobPhotos.position} limit 1)`,
    })
    .from(jobs)
    .innerJoin(crafts, eq(crafts.slug, jobs.craftSlug))
    .innerJoin(communes, eq(communes.slug, jobs.communeSlug))
    .where(where)
    .orderBy(desc(jobs.createdAt))
    .limit(50);

  return rows.map((r) => ({
    id: r.id,
    status: r.status,
    urgency: r.urgency,
    description: r.description,
    craft: { slug: r.craftSlug, nameAr: r.craftAr },
    commune: { slug: r.communeSlug, nameAr: r.communeAr },
    offersCount: Number(r.offersCount),
    photoPath: r.photoPath,
    createdAt: r.createdAt.toISOString(),
  }));
}
