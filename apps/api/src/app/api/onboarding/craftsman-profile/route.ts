import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  clientProfiles,
  craftsmanCrafts,
  craftsmanPortfolioPhotos,
  craftsmanProfiles,
  craftsmanServiceCommunes,
  craftsmanWorkingHours,
} from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { verifyUserImage } from "@/lib/imagekit";
import { loadCatalogSlugs } from "@/lib/onboarding/catalog";
import { OTHER_CRAFT, validateCraftsmanProfile } from "@/lib/onboarding/craftsman-validation";
import { loadOnboardingState } from "@/lib/onboarding/state";
import { ensureUser } from "@/lib/users";

/** Postgres unique_violation, possibly wrapped by Drizzle (DrizzleQueryError.cause). */
function isUniqueViolation(err: unknown): boolean {
  for (let e: unknown = err; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: unknown }).code === "23505") return true;
  }
  return false;
}

/**
 * POST /api/onboarding/craftsman-profile  (body: CraftsmanProfileInput)
 * Completes craftsman onboarding in one transaction: the profile, its crafts, service communes
 * and working hours are written together or not at all. The profile row only ever exists for a
 * completed onboarding, so a second submission is refused (409) instead of overwriting it.
 */
export const POST = handler("POST /api/onboarding/craftsman-profile", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  if (user.role !== "craftsman") throw new ApiError(409, "role_required");

  const [existing, clientProfile] = await Promise.all([
    db.query.craftsmanProfiles.findFirst({
      where: eq(craftsmanProfiles.userId, user.id),
      columns: { id: true },
    }),
    db.query.clientProfiles.findFirst({
      where: eq(clientProfiles.userId, user.id),
      columns: { onboardingCompletedAt: true },
    }),
  ]);
  if (existing || clientProfile?.onboardingCompletedAt) throw new ApiError(409, "already_completed");

  const result = validateCraftsmanProfile(await readJson(req), await loadCatalogSlugs());
  if (!result.ok) {
    const tooYoung = result.errors.some((e) => e.code === "too_young");
    throw new ApiError(422, tooYoung ? "too_young" : "validation_failed", result.errors);
  }
  const v = result.value;

  // Only files that ImageKit confirms are in this user's folder are saved.
  const [photo, ...portfolio] = await Promise.all(
    [v.photo, ...v.portfolio].map((img) => (img ? verifyUserImage(img, user.id) : null)),
  );

  const profileId = crypto.randomUUID();
  const now = new Date();
  const portfolioRows = portfolio.flatMap((img, position) =>
    img ? [{ profileId, fileId: img.fileId, filePath: img.filePath, position }] : [],
  );

  try {
    // neon-http runs a batch as a single transaction.
    await db.batch([
      db.insert(craftsmanProfiles).values({
        id: profileId,
        userId: user.id,
        firstName: v.firstName,
        lastName: v.lastName,
        birthDate: v.birthDate,
        birthPlace: v.birthPlace,
        experienceYears: v.experienceYears,
        qualification: v.qualification,
        mainCommuneSlug: v.mainCommune,
        availableNow: v.availableNow,
        bio: v.bio,
        photoFileId: photo?.fileId ?? null,
        photoPath: photo?.filePath ?? null,
        onboardingCompletedAt: now,
        createdAt: now,
        updatedAt: now,
      }),
      db.insert(craftsmanCrafts).values(
        [v.primaryCraft, ...v.specialties].map((slug, i) => ({
          profileId,
          craftSlug: slug,
          isPrimary: i === 0,
          customCraftName: slug === OTHER_CRAFT ? v.otherCraftName : null,
        })),
      ),
      db
        .insert(craftsmanServiceCommunes)
        .values(v.servedCommunes.map((communeSlug) => ({ profileId, communeSlug }))),
      db.insert(craftsmanWorkingHours).values(
        v.workingHours.map((h) => ({ profileId, weekday: h.weekday, startsAt: h.start, endsAt: h.end })),
      ),
      ...(portfolioRows.length ? [db.insert(craftsmanPortfolioPhotos).values(portfolioRows)] : []),
    ]);
  } catch (err) {
    // A concurrent submission won the unique user_id: report it like any repeat.
    if (isUniqueViolation(err)) throw new ApiError(409, "already_completed");
    throw err;
  }

  return json(req, { state: await loadOnboardingState(user) }, 201);
});

export const OPTIONS = preflight;
