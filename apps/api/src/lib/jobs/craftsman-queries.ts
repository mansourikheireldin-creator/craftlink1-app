import { and, asc, desc, eq, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  clientProfiles,
  communes,
  crafts,
  craftsmanCrafts,
  craftsmanProfiles,
  craftsmanServiceCommunes,
  jobPhotos,
  jobs,
  offers,
  reviews,
  type JobStatus,
  type JobUrgency,
  type OfferStatus,
  type User,
} from "@/db/schema";
import { ApiError } from "@/lib/http";
import { blockedBetween, notBanned } from "@/lib/safety";

/** Craftsman job routes: the active mode must be craftsman, with a finished craftsman profile. */
export async function requireCraftsman(user: User): Promise<string> {
  if (user.role !== "craftsman") throw new ApiError(409, "craftsman_mode_required");
  const profile = await db.query.craftsmanProfiles.findFirst({
    where: eq(craftsmanProfiles.userId, user.id),
    columns: { id: true },
  });
  if (!profile) throw new ApiError(409, "not_craftsman");
  return profile.id;
}

export type MyOffer = {
  id: string;
  priceDzd: number;
  message: string;
  status: OfferStatus;
  /** Phase 8: who marked the work done first, when it was confirmed, and the client's rating. */
  doneRequestedBy: "client" | "craftsman" | null;
  completedAt: string | null;
  reviewRating: number | null;
};

/** A request as a craftsman sees it. */
export type CraftsmanJob = {
  id: string;
  status: JobStatus;
  urgency: JobUrgency;
  description: string;
  craft: { slug: string; nameAr: string };
  commune: { slug: string; nameAr: string };
  photoPath: string | null;
  createdAt: string;
  /** This craftsman's offer on the job, if any. */
  myOffer: MyOffer | null;
};

export type CraftsmanJobDetail = CraftsmanJob & {
  photos: string[];
  clientFirstName: string | null;
  /** True when the client no longer takes new offers. */
  acceptingOffers: boolean;
};

/**
 * Open, still taking offers, matching one of the craftsman's crafts and served communes, and not
 * posted by the craftsman's own account.
 */
function matches(profileId: string, userId: string): SQL {
  // in_progress jobs still take offers while the client keeps them open (more craftsmen wanted).
  return sql`(${jobs.status} in ('open', 'in_progress') and not ${jobs.offersClosed} and ${jobs.clientUserId} <> ${userId}
    and not ${blockedBetween(userId, jobs.clientUserId)} and ${notBanned(jobs.clientUserId)}
    and exists (select 1 from ${craftsmanCrafts} where ${craftsmanCrafts.profileId} = ${profileId} and ${craftsmanCrafts.craftSlug} = ${jobs.craftSlug})
    and exists (select 1 from ${craftsmanServiceCommunes} where ${craftsmanServiceCommunes.profileId} = ${profileId} and ${craftsmanServiceCommunes.communeSlug} = ${jobs.communeSlug}))`;
}

/** Visible to the craftsman: a current match, or any job they already made an offer on. */
function visible(profileId: string, userId: string): SQL {
  return sql`(${matches(profileId, userId)} or ${offers.id} is not null)`;
}

function baseQuery(profileId: string) {
  return db
    .select({
      id: jobs.id,
      status: jobs.status,
      urgency: jobs.urgency,
      description: jobs.description,
      offersClosed: jobs.offersClosed,
      clientUserId: jobs.clientUserId,
      createdAt: jobs.createdAt,
      craftSlug: crafts.slug,
      craftAr: crafts.nameAr,
      communeSlug: communes.slug,
      communeAr: communes.nameAr,
      photoPath: sql<string | null>`(select ${jobPhotos.filePath} from ${jobPhotos} where ${jobPhotos.jobId} = ${jobs.id} order by ${jobPhotos.position} limit 1)`,
      offerId: offers.id,
      offerPrice: offers.priceDzd,
      offerMessage: offers.message,
      offerStatus: offers.status,
      offerDoneBy: offers.doneRequestedBy,
      offerCompletedAt: offers.completedAt,
      reviewRating: sql<number | null>`(select ${reviews.rating} from ${reviews} where ${reviews.offerId} = ${offers.id})`,
    })
    .from(jobs)
    .innerJoin(crafts, eq(crafts.slug, jobs.craftSlug))
    .innerJoin(communes, eq(communes.slug, jobs.communeSlug))
    .leftJoin(offers, and(eq(offers.jobId, jobs.id), eq(offers.craftsmanProfileId, profileId)));
}

type Row = Awaited<ReturnType<ReturnType<typeof baseQuery>["execute"]>>[number];

function toJob(r: Row): CraftsmanJob {
  return {
    id: r.id,
    status: r.status,
    urgency: r.urgency,
    description: r.description,
    craft: { slug: r.craftSlug, nameAr: r.craftAr },
    commune: { slug: r.communeSlug, nameAr: r.communeAr },
    photoPath: r.photoPath,
    createdAt: r.createdAt.toISOString(),
    myOffer:
      r.offerId && r.offerStatus && r.offerPrice !== null && r.offerMessage !== null
        ? {
            id: r.offerId,
            priceDzd: r.offerPrice,
            message: r.offerMessage,
            status: r.offerStatus,
            doneRequestedBy: r.offerDoneBy,
            completedAt: r.offerCompletedAt?.toISOString() ?? null,
            reviewRating: r.reviewRating === null ? null : Number(r.reviewRating),
          }
        : null,
  };
}

/** The craftsman's Requests tab: urgent first, then newest. */
export async function listCraftsmanJobs(profileId: string, userId: string): Promise<CraftsmanJob[]> {
  const rows = await baseQuery(profileId)
    .where(visible(profileId, userId))
    .orderBy(sql`${jobs.urgency} = 'urgent' desc`, desc(jobs.createdAt))
    .limit(50);
  return rows.map(toJob);
}

/** One request, if the craftsman may see it; null otherwise (the route answers 404). */
export async function getCraftsmanJob(jobId: string, profileId: string, userId: string): Promise<CraftsmanJobDetail | null> {
  const [row] = await baseQuery(profileId)
    .where(and(eq(jobs.id, jobId), visible(profileId, userId)))
    .limit(1);
  if (!row) return null;

  const [photos, client] = await Promise.all([
    db.select({ path: jobPhotos.filePath }).from(jobPhotos).where(eq(jobPhotos.jobId, jobId)).orderBy(asc(jobPhotos.position)),
    db.query.clientProfiles.findFirst({ where: eq(clientProfiles.userId, row.clientUserId), columns: { firstName: true } }),
  ]);
  return {
    ...toJob(row),
    photos: photos.map((p) => p.path),
    clientFirstName: client?.firstName ?? null,
    acceptingOffers: (row.status === "open" || row.status === "in_progress") && !row.offersClosed,
  };
}
