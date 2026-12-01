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
  type ClientProfile,
  type User,
} from "@/db/schema";
import { ADULT_AGE, ageOn, parseIsoDate, todayIn } from "./age";

export type OnboardingStep = "role" | "client_profile" | "safety_notice" | "craftsman_profile" | "complete";

/** What the craftsman dashboard shows. Present only once craftsman onboarding is complete. */
export type CraftsmanSummary = {
  /** craftsman_profiles.id — the public profile is /api/craftsmen/:id. */
  id: string;
  firstName: string;
  lastName: string;
  primaryCraft: { slug: string; nameAr: string };
  /** The typed craft name when "other" was chosen (as primary or specialty). */
  otherCraftName: string | null;
  specialtiesCount: number;
  mainCommune: { slug: string; nameAr: string };
  servedCommunesCount: number;
  workingDaysCount: number;
  /** Served commune slugs (always includes the main commune), for the area/hours editor. */
  servedCommunes: string[];
  /** One entry per working day, sorted by weekday (0 = Sunday); times are HH:MM. */
  workingHours: { weekday: number; start: string; end: string }[];
  availableNow: boolean;
  /** Editable professional profile (Phase 5). */
  bio: string | null;
  photo: { fileId: string; filePath: string } | null;
  portfolio: { fileId: string; filePath: string }[];
};

type LoadedCraftsman = CraftsmanSummary & { completedAt: Date };

/** The single, server-computed view of a user's onboarding. The app routes from this. */
export type OnboardingState = {
  role: User["role"];
  step: OnboardingStep;
  /** True when the saved birth date makes the user 15–17. */
  requiresSafetyNotice: boolean;
  completedAt: string | null;
  /** Client profile (client flow). */
  profile: {
    firstName: string;
    lastName: string;
    birthDate: string;
    /** National number without +213, as the app's field shows it. */
    publicPhone: string | null;
    showPublicPhone: boolean;
  } | null;
  /** Craftsman profile summary (craftsman flow), once complete. */
  craftsman: CraftsmanSummary | null;
};

export function isMinor(birthDate: string, now: Date = new Date()): boolean {
  const birth = parseIsoDate(birthDate);
  return birth !== null && ageOn(birth, todayIn(undefined, now)) < ADULT_AGE;
}

export function toOnboardingState(
  user: User,
  profile: ClientProfile | undefined | null,
  craftsman: LoadedCraftsman | null = null,
): OnboardingState {
  const requiresSafetyNotice = profile ? isMinor(profile.birthDate) : false;

  let step: OnboardingStep;
  if (craftsman || profile?.onboardingCompletedAt) step = "complete";
  else if (user.role === "craftsman") step = "craftsman_profile";
  else if (user.role !== "client") step = "role";
  else if (!profile) step = "client_profile";
  else step = requiresSafetyNotice ? "safety_notice" : "client_profile";

  const completedAt = craftsman?.completedAt ?? profile?.onboardingCompletedAt ?? null;
  let summary: CraftsmanSummary | null = null;
  if (craftsman) {
    const { completedAt: _completedAt, ...rest } = craftsman;
    summary = rest;
  }

  return {
    role: user.role,
    step,
    requiresSafetyNotice,
    completedAt: completedAt?.toISOString() ?? null,
    profile: profile
      ? {
          firstName: profile.firstName,
          lastName: profile.lastName,
          birthDate: profile.birthDate,
          publicPhone: profile.publicPhone?.replace(/^\+213/, "") ?? null,
          showPublicPhone: profile.showPublicPhone,
        }
      : null,
    craftsman: summary,
  };
}

/** The craftsman summary for a user, or null when they have no craftsman profile. */
export async function loadCraftsmanSummary(userId: string): Promise<LoadedCraftsman | null> {
  const [row] = await db
    .select({
      id: craftsmanProfiles.id,
      firstName: craftsmanProfiles.firstName,
      lastName: craftsmanProfiles.lastName,
      availableNow: craftsmanProfiles.availableNow,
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
    mainCommune: { slug: row.mainCommuneSlug, nameAr: row.mainCommuneAr },
    servedCommunesCount: served.length,
    workingDaysCount: days.length,
    servedCommunes: served.map((s) => s.slug),
    // Postgres `time` comes back as HH:MM:SS; the app works in HH:MM.
    workingHours: days.map((d) => ({ weekday: d.weekday, start: d.start.slice(0, 5), end: d.end.slice(0, 5) })),
    availableNow: row.availableNow,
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
