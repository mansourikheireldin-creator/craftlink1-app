import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  clientProfiles,
  communes,
  crafts,
  craftsmanCrafts,
  craftsmanPortfolioPhotos,
  craftsmanProfiles,
  craftsmanServiceCommunes,
  craftsmanWorkingHours,
  type User,
} from "@/db/schema";
import { toOnboardingState, type LoadedCraftsman, type OnboardingState } from "./state-view";

export * from "./state-view";


/** The craftsman summary for a user, or null when they have no craftsman profile. */
export async function loadCraftsmanSummary(userId: string): Promise<LoadedCraftsman | null> {
  const [row] = await db
    .select({
      id: craftsmanProfiles.id,
      firstName: craftsmanProfiles.firstName,
      lastName: craftsmanProfiles.lastName,
      availableNow: craftsmanProfiles.availableNow,
      verificationStatus: craftsmanProfiles.verificationStatus,
      verificationNote: craftsmanProfiles.verificationNote,
      bio: craftsmanProfiles.bio,
      photoFileId: craftsmanProfiles.photoFileId,
      photoPath: craftsmanProfiles.photoPath,
      completedAt: craftsmanProfiles.onboardingCompletedAt,
      mainCommuneSlug: communes.slug,
      mainCommuneAr: communes.nameAr,
    })
    .from(craftsmanProfiles)
    .innerJoin(communes, eq(communes.slug, craftsmanProfiles.mainCommuneSlug))
    .where(eq(craftsmanProfiles.userId, userId))
    .limit(1);
  if (!row) return null;

  const [craftRows, served, days, photos] = await db.batch([
    db
      .select({
        slug: crafts.slug,
        nameAr: crafts.nameAr,
        isPrimary: craftsmanCrafts.isPrimary,
        customName: craftsmanCrafts.customCraftName,
      })
      .from(craftsmanCrafts)
      .innerJoin(crafts, eq(crafts.slug, craftsmanCrafts.craftSlug))
      .where(eq(craftsmanCrafts.profileId, row.id)),
    db
      .select({ slug: craftsmanServiceCommunes.communeSlug })
      .from(craftsmanServiceCommunes)
      .where(eq(craftsmanServiceCommunes.profileId, row.id)),
    db
      .select({
        weekday: craftsmanWorkingHours.weekday,
        start: craftsmanWorkingHours.startsAt,
        end: craftsmanWorkingHours.endsAt,
      })
      .from(craftsmanWorkingHours)
      .where(eq(craftsmanWorkingHours.profileId, row.id))
      .orderBy(asc(craftsmanWorkingHours.weekday)),
    db
      .select({ fileId: craftsmanPortfolioPhotos.fileId, filePath: craftsmanPortfolioPhotos.filePath })
      .from(craftsmanPortfolioPhotos)
      .where(eq(craftsmanPortfolioPhotos.profileId, row.id))
      .orderBy(asc(craftsmanPortfolioPhotos.position)),
  ]);

  const primary = craftRows.find((c) => c.isPrimary) ?? craftRows[0];
  return {
    id: row.id,
    firstName: row.firstName,
    lastName: row.lastName,
    bio: row.bio,
    photo: row.photoFileId && row.photoPath ? { fileId: row.photoFileId, filePath: row.photoPath } : null,
    portfolio: photos,
    primaryCraft: { slug: primary?.slug ?? "other", nameAr: primary?.nameAr ?? "" },
    otherCraftName: craftRows.find((c) => c.customName)?.customName ?? null,
    specialtiesCount: craftRows.filter((c) => !c.isPrimary).length,
    specialties: craftRows.filter((c) => !c.isPrimary).map((c) => c.slug),
    mainCommune: { slug: row.mainCommuneSlug, nameAr: row.mainCommuneAr },
    servedCommunesCount: served.length,
    workingDaysCount: days.length,
    servedCommunes: served.map((s) => s.slug),
    // Postgres `time` comes back as HH:MM:SS; the app works in HH:MM.
    workingHours: days.map((d) => ({ weekday: d.weekday, start: d.start.slice(0, 5), end: d.end.slice(0, 5) })),
    availableNow: row.availableNow,
    verification: { status: row.verificationStatus, note: row.verificationNote },
    completedAt: row.completedAt,
  };
}

export async function loadOnboardingState(user: User): Promise<OnboardingState> {
  const [profile, craftsman] = await Promise.all([
    db.query.clientProfiles.findFirst({ where: eq(clientProfiles.userId, user.id) }),
    loadCraftsmanSummary(user.id),
  ]);
  return toOnboardingState(user, profile, craftsman);
}
