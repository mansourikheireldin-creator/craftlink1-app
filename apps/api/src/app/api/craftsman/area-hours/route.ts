import { eq } from "drizzle-orm";
import { db } from "@/db";
import { craftsmanProfiles, craftsmanServiceCommunes, craftsmanWorkingHours } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { loadCatalogSlugs } from "@/lib/onboarding/catalog";
import { validateAreaHoursEdit } from "@/lib/onboarding/craftsman-validation";
import { loadOnboardingState } from "@/lib/onboarding/state";
import { ensureUser } from "@/lib/users";

/**
 * PUT /api/craftsman/area-hours  { mainCommune, servedCommunes, workingHours }
 * Edits the signed-in craftsman's service area and working hours (Phase 5). All three are
 * replaced together, with the same rules as onboarding.
 */
export const PUT = handler("PUT /api/craftsman/area-hours", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const profile = await db.query.craftsmanProfiles.findFirst({
    where: eq(craftsmanProfiles.userId, user.id),
    columns: { id: true },
  });
  if (!profile) throw new ApiError(409, "not_craftsman");

  const result = validateAreaHoursEdit(await readJson(req), await loadCatalogSlugs());
  if (!result.ok) throw new ApiError(422, "validation_failed", result.errors);
  const v = result.value;
  const profileId = profile.id;

  // neon-http runs a batch as one transaction: old rows go before the new ones arrive.
  await db.batch([
    db
      .update(craftsmanProfiles)
      .set({ mainCommuneSlug: v.mainCommune, updatedAt: new Date() })
      .where(eq(craftsmanProfiles.id, profileId)),
    db.delete(craftsmanServiceCommunes).where(eq(craftsmanServiceCommunes.profileId, profileId)),
    db.insert(craftsmanServiceCommunes).values(v.servedCommunes.map((communeSlug) => ({ profileId, communeSlug }))),
    db.delete(craftsmanWorkingHours).where(eq(craftsmanWorkingHours.profileId, profileId)),
    db
      .insert(craftsmanWorkingHours)
      .values(v.workingHours.map((h) => ({ profileId, weekday: h.weekday, startsAt: h.start, endsAt: h.end }))),
  ]);

  return json(req, { state: await loadOnboardingState(user) });
});

export const OPTIONS = preflight;
