import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { clientProfiles, communes, crafts, jobPhotos, jobs, offers, type User } from "@/db/schema";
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

export async function listMyJobs(userId: string): Promise<MyJob[]> {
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
    .where(eq(jobs.clientUserId, userId))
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
