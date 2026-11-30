import { eq } from "drizzle-orm";
import { db } from "@/db";
import { craftsmanPortfolioPhotos, craftsmanProfiles } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { verifyUserImage } from "@/lib/imagekit";
import { validateProfileEdit } from "@/lib/onboarding/craftsman-validation";
import { loadOnboardingState } from "@/lib/onboarding/state";
import { ensureUser } from "@/lib/users";

/**
 * PUT /api/craftsman/profile  { bio, photo, portfolio }
 * Edits the signed-in craftsman's professional profile (Phase 5). The three fields are replaced
 * together; photos must already be on ImageKit in the user's own folder (checked here).
 */
export const PUT = handler("PUT /api/craftsman/profile", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const profile = await db.query.craftsmanProfiles.findFirst({
    where: eq(craftsmanProfiles.userId, user.id),
    columns: { id: true },
  });
  if (!profile) throw new ApiError(409, "not_craftsman");

  const result = validateProfileEdit(await readJson(req));
  if (!result.ok) throw new ApiError(422, "validation_failed", result.errors);
  const v = result.value;

  const [photo, ...portfolio] = await Promise.all(
    [v.photo, ...v.portfolio].map((img) => (img ? verifyUserImage(img, user.id) : null)),
  );
  const rows = portfolio.flatMap((img, position) =>
    img ? [{ profileId: profile.id, fileId: img.fileId, filePath: img.filePath, position }] : [],
  );

  // neon-http runs a batch as one transaction: old portfolio rows go before the new ones arrive.
  await db.batch([
    db
      .update(craftsmanProfiles)
      .set({
        bio: v.bio,
        photoFileId: photo?.fileId ?? null,
        photoPath: photo?.filePath ?? null,
        updatedAt: new Date(),
      })
      .where(eq(craftsmanProfiles.id, profile.id)),
    db.delete(craftsmanPortfolioPhotos).where(eq(craftsmanPortfolioPhotos.profileId, profile.id)),
    ...(rows.length ? [db.insert(craftsmanPortfolioPhotos).values(rows)] : []),
  ]);

  return json(req, { state: await loadOnboardingState(user) });
});

export const OPTIONS = preflight;
