import { and, asc, desc, eq, exists, ilike, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  communes,
  craftsmanCrafts,
  craftsmanPortfolioPhotos,
  craftsmanProfiles,
  craftsmanServiceCommunes,
  craftsmanWorkingHours,
  crafts,
  clientProfiles,
  reviews,
} from "@/db/schema";
import { blockedBetween, notBanned } from "@/lib/safety";
import { likePattern, type DirectoryFilters } from "./filters";

/**
 * Read-only directory queries. A craftsman_profiles row only exists for a finished onboarding,
 * so every row is listable. Private fields (birth date, birth place) are never selected.
 */

const cp = craftsmanProfiles;
const primary = alias(craftsmanCrafts, "primary_craft");

export type CraftName = { slug: string; nameAr: string; nameFr: string; nameEn: string };
export type CommuneName = { slug: string; nameAr: string; nameFr: string };

export type CraftsmanCard = {
  id: string;
  firstName: string;
  lastName: string;
  photoPath: string | null;
  availableNow: boolean;
  experienceYears: number;
  primaryCraft: CraftName;
  /** The typed craft name when the primary craft is "other". */
  otherCraftName: string | null;
  mainCommune: CommuneName;
  /** Phase 8: average of the client reviews (one decimal), null when there are none. */
  rating: { average: number | null; count: number };
  /** Phase 9: certificates checked by an admin. */
  verified: boolean;
};

const ratingOf = (sum: number, count: number) => ({
  average: count ? Math.round((sum / count) * 10) / 10 : null,
  count,
});

function matchesFilters(f: DirectoryFilters) {
  const pattern = f.q ? likePattern(f.q) : null;
  return and(
    f.availableNow ? eq(cp.availableNow, true) : undefined,
    f.craft
      ? exists(
          db
            .select({ one: sql`1` })
            .from(craftsmanCrafts)
            .where(and(eq(craftsmanCrafts.profileId, cp.id), eq(craftsmanCrafts.craftSlug, f.craft))),
        )
      : undefined,
    f.commune
      ? exists(
          db
            .select({ one: sql`1` })
            .from(craftsmanServiceCommunes)
            .where(
              and(eq(craftsmanServiceCommunes.profileId, cp.id), eq(craftsmanServiceCommunes.communeSlug, f.commune)),
            ),
        )
      : undefined,
    pattern
      ? or(
          ilike(sql`${cp.firstName} || ' ' || ${cp.lastName}`, pattern),
          ilike(sql`${cp.lastName} || ' ' || ${cp.firstName}`, pattern),
          exists(
            db
              .select({ one: sql`1` })
              .from(craftsmanCrafts)
              .innerJoin(crafts, eq(crafts.slug, craftsmanCrafts.craftSlug))
              .where(
                and(
                  eq(craftsmanCrafts.profileId, cp.id),
                  or(
                    ilike(crafts.nameAr, pattern),
                    ilike(crafts.nameFr, pattern),
                    ilike(crafts.nameEn, pattern),
                    ilike(craftsmanCrafts.customCraftName, pattern),
                  ),
                ),
              ),
          ),
        )
      : undefined,
  );
}

/** One page of craftsmen: available now first, then the most recently joined. */
export async function listCraftsmen(
  f: DirectoryFilters,
  viewerUserId: string,
): Promise<{ items: CraftsmanCard[]; hasMore: boolean }> {
  const rows = await db
    .select({
      id: cp.id,
      firstName: cp.firstName,
      lastName: cp.lastName,
      photoPath: cp.photoPath,
      availableNow: cp.availableNow,
      experienceYears: cp.experienceYears,
      ratingSum: cp.ratingSum,
      ratingCount: cp.ratingCount,
      verificationStatus: cp.verificationStatus,
      craftSlug: crafts.slug,
      craftNameAr: crafts.nameAr,
      craftNameFr: crafts.nameFr,
      craftNameEn: crafts.nameEn,
      otherCraftName: primary.customCraftName,
      communeSlug: communes.slug,
      communeNameAr: communes.nameAr,
      communeNameFr: communes.nameFr,
    })
    .from(cp)
    .innerJoin(primary, and(eq(primary.profileId, cp.id), eq(primary.isPrimary, true)))
    .innerJoin(crafts, eq(crafts.slug, primary.craftSlug))
    .innerJoin(communes, eq(communes.slug, cp.mainCommuneSlug))
    .where(and(matchesFilters(f), sql`not ${blockedBetween(viewerUserId, cp.userId)}`, notBanned(cp.userId)))
    .orderBy(desc(cp.availableNow), desc(cp.onboardingCompletedAt), asc(cp.id))
    .limit(f.limit + 1)
    .offset(f.offset);

  return {
    hasMore: rows.length > f.limit,
    items: rows.slice(0, f.limit).map((r) => ({
      id: r.id,
      firstName: r.firstName,
      lastName: r.lastName,
      photoPath: r.photoPath,
      availableNow: r.availableNow,
      experienceYears: r.experienceYears,
      primaryCraft: { slug: r.craftSlug, nameAr: r.craftNameAr, nameFr: r.craftNameFr, nameEn: r.craftNameEn },
      otherCraftName: r.otherCraftName,
      mainCommune: { slug: r.communeSlug, nameAr: r.communeNameAr, nameFr: r.communeNameFr },
      rating: ratingOf(r.ratingSum, r.ratingCount),
      verified: r.verificationStatus === "verified",
    })),
  };
}

export type CraftsmanDetails = Omit<CraftsmanCard, "primaryCraft" | "otherCraftName"> & {
  qualification: "certificate" | "experience_only";
  bio: string | null;
  /** Primary craft first. */
  crafts: (CraftName & { isPrimary: boolean; customName: string | null })[];
  servedCommunes: CommuneName[];
  /** weekday as Date#getDay (0 = Sunday); times HH:MM. */
  workingHours: { weekday: number; start: string; end: string }[];
  portfolio: { fileId: string; filePath: string }[];
  /** The latest reviews, newest first; the reviewer is shown by first name only. */
  reviews: { rating: number; comment: string | null; reviewerFirstName: string | null; createdAt: string }[];
};

/** A public craftsman profile, or null when there is none with that id. */
export async function getCraftsman(id: string, viewerUserId: string): Promise<CraftsmanDetails | null> {
  const [profileRows, craftRows, communeRows, hourRows, photoRows, reviewRows] = await db.batch([
    db
      .select({
        id: cp.id,
        firstName: cp.firstName,
        lastName: cp.lastName,
        photoPath: cp.photoPath,
        availableNow: cp.availableNow,
        experienceYears: cp.experienceYears,
        qualification: cp.qualification,
        bio: cp.bio,
        ratingSum: cp.ratingSum,
        ratingCount: cp.ratingCount,
        verificationStatus: cp.verificationStatus,
        communeSlug: communes.slug,
        communeNameAr: communes.nameAr,
        communeNameFr: communes.nameFr,
      })
      .from(cp)
      .innerJoin(communes, eq(communes.slug, cp.mainCommuneSlug))
      .where(and(eq(cp.id, id), sql`not ${blockedBetween(viewerUserId, cp.userId)}`, notBanned(cp.userId)))
      .limit(1),
    db
      .select({
        slug: crafts.slug,
        nameAr: crafts.nameAr,
        nameFr: crafts.nameFr,
        nameEn: crafts.nameEn,
        isPrimary: craftsmanCrafts.isPrimary,
        customName: craftsmanCrafts.customCraftName,
      })
      .from(craftsmanCrafts)
      .innerJoin(crafts, eq(crafts.slug, craftsmanCrafts.craftSlug))
      .where(eq(craftsmanCrafts.profileId, id))
      .orderBy(desc(craftsmanCrafts.isPrimary), asc(crafts.sortOrder)),
    db
      .select({ slug: communes.slug, nameAr: communes.nameAr, nameFr: communes.nameFr })
      .from(craftsmanServiceCommunes)
      .innerJoin(communes, eq(communes.slug, craftsmanServiceCommunes.communeSlug))
      .where(eq(craftsmanServiceCommunes.profileId, id))
      .orderBy(asc(communes.nameFr)),
    db
      .select({
        weekday: craftsmanWorkingHours.weekday,
        start: craftsmanWorkingHours.startsAt,
        end: craftsmanWorkingHours.endsAt,
      })
      .from(craftsmanWorkingHours)
      .where(eq(craftsmanWorkingHours.profileId, id))
      .orderBy(asc(craftsmanWorkingHours.weekday)),
    db
      .select({ fileId: craftsmanPortfolioPhotos.fileId, filePath: craftsmanPortfolioPhotos.filePath })
      .from(craftsmanPortfolioPhotos)
      .where(eq(craftsmanPortfolioPhotos.profileId, id))
      .orderBy(asc(craftsmanPortfolioPhotos.position)),
    db
      .select({
        rating: reviews.rating,
        comment: reviews.comment,
        reviewerFirstName: clientProfiles.firstName,
        createdAt: reviews.createdAt,
      })
      .from(reviews)
      .leftJoin(clientProfiles, eq(clientProfiles.userId, reviews.clientUserId))
      .where(eq(reviews.craftsmanProfileId, id))
      .orderBy(desc(reviews.createdAt))
      .limit(10),
  ]);

  const p = profileRows[0];
  if (!p) return null;
  return {
    id: p.id,
    firstName: p.firstName,
    lastName: p.lastName,
    photoPath: p.photoPath,
    availableNow: p.availableNow,
    experienceYears: p.experienceYears,
    qualification: p.qualification,
    bio: p.bio,
    mainCommune: { slug: p.communeSlug, nameAr: p.communeNameAr, nameFr: p.communeNameFr },
    crafts: craftRows,
    servedCommunes: communeRows,
    // Postgres returns HH:MM:SS; the app works in HH:MM.
    workingHours: hourRows.map((h) => ({ weekday: h.weekday, start: h.start.slice(0, 5), end: h.end.slice(0, 5) })),
    portfolio: photoRows,
    rating: ratingOf(p.ratingSum, p.ratingCount),
    verified: p.verificationStatus === "verified",
    reviews: reviewRows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
  };
}
