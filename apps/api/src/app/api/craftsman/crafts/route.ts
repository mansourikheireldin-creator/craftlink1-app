import { eq } from "drizzle-orm";
import { db } from "@/db";
import { craftsmanCrafts, craftsmanProfiles } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { loadCatalogSlugs } from "@/lib/onboarding/catalog";
import { OTHER_CRAFT, validateCraftsEdit } from "@/lib/onboarding/craftsman-validation";
import { loadOnboardingState } from "@/lib/onboarding/state";
import { ensureUser } from "@/lib/users";

/**
 * PUT /api/craftsman/crafts  { primaryCraft, specialties, otherCraftName }
 * Edits the signed-in craftsman's crafts (Phase 5), with the same rules as onboarding.
 */
export const PUT = handler("PUT /api/craftsman/crafts", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const profile = await db.query.craftsmanProfiles.findFirst({
    where: eq(craftsmanProfiles.userId, user.id),
    columns: { id: true },
  });
  if (!profile) throw new ApiError(409, "not_craftsman");

  const result = validateCraftsEdit(await readJson(req), await loadCatalogSlugs());
  if (!result.ok) throw new ApiError(422, "validation_failed", result.errors);
  const v = result.value;
  const profileId = profile.id;

  // neon-http runs a batch as one transaction: the old rows go before the new ones arrive.
  await db.batch([
    db.delete(craftsmanCrafts).where(eq(craftsmanCrafts.profileId, profileId)),
    db.insert(craftsmanCrafts).values(
      [v.primaryCraft, ...v.specialties].map((slug, i) => ({
        profileId,
        craftSlug: slug,
        isPrimary: i === 0,
        customCraftName: slug === OTHER_CRAFT ? v.otherCraftName : null,
      })),
    ),
    db.update(craftsmanProfiles).set({ updatedAt: new Date() }).where(eq(craftsmanProfiles.id, profileId)),
  ]);

  return json(req, { state: await loadOnboardingState(user) });
});

export const OPTIONS = preflight;
