import { eq } from "drizzle-orm";
import { db } from "@/db";
import { clientProfiles } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { toOnboardingState } from "@/lib/onboarding/state";
import { validateClientProfileEdit } from "@/lib/onboarding/validation";
import { ensureUser } from "@/lib/users";

/**
 * PUT /api/client/profile  { firstName, lastName, publicPhone: string | null, showPublicPhone }
 * Edits the signed-in client's completed profile (Phase 5). The birth date is not editable.
 */
export const PUT = handler("PUT /api/client/profile", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const profile = await db.query.clientProfiles.findFirst({ where: eq(clientProfiles.userId, user.id) });
  if (!profile?.onboardingCompletedAt) throw new ApiError(409, "onboarding_incomplete");

  const result = validateClientProfileEdit(await readJson(req), profile.birthDate);
  if (!result.ok) throw new ApiError(422, "validation_failed", result.errors);
  const v = result.value;

  const [updated] = await db
    .update(clientProfiles)
    .set({
      firstName: v.firstName,
      lastName: v.lastName,
      publicPhone: v.publicPhone,
      showPublicPhone: v.showPublicPhone,
      updatedAt: new Date(),
    })
    .where(eq(clientProfiles.id, profile.id))
    .returning();

  return json(req, { state: toOnboardingState(user, updated) });
});

export const OPTIONS = preflight;
