import { isNull } from "drizzle-orm";
import { db } from "@/db";
import { clientProfiles } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { ADULT_AGE } from "@/lib/onboarding/age";
import { loadOnboardingState } from "@/lib/onboarding/state";
import { validateClientProfile } from "@/lib/onboarding/validation";
import { ensureUser } from "@/lib/users";

/**
 * PUT /api/onboarding/client-profile
 * { firstName, lastName, birthDate: "YYYY-MM-DD", publicPhone?: string | null, showPublicPhone?: boolean }
 *
 * Validates on the server (including the 15+ minimum age), then upserts the single profile row.
 * Adults finish onboarding here; 15–17 year olds still need the safety acknowledgement.
 * A completed profile is not changed by this endpoint (profile editing is a separate feature).
 */
export const PUT = handler("PUT /api/onboarding/client-profile", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  if (user.role !== "client") throw new ApiError(409, "role_required");

  const result = validateClientProfile(await readJson(req));
  if (!result.ok) {
    const tooYoung = result.errors.some((e) => e.code === "too_young");
    throw new ApiError(422, tooYoung ? "too_young" : "validation_failed", result.errors);
  }

  const { value, age } = result;
  const now = new Date();
  const isAdult = age >= ADULT_AGE;
  const fields = {
    firstName: value.firstName,
    lastName: value.lastName,
    birthDate: value.birthDate,
    publicPhone: value.publicPhone,
    showPublicPhone: value.showPublicPhone,
    // A changed birth date resets any earlier acknowledgement; minors acknowledge again.
    safetyNoticeAcknowledgedAt: null,
    onboardingCompletedAt: isAdult ? now : null,
    updatedAt: now,
  };

  // One statement: the unique user_id makes duplicate profiles impossible, and `setWhere`
  // refuses to touch a profile that already completed onboarding (even under concurrent calls).
  const [profile] = await db
    .insert(clientProfiles)
    .values({ userId: user.id, ...fields })
    .onConflictDoUpdate({
      target: clientProfiles.userId,
      set: fields,
      setWhere: isNull(clientProfiles.onboardingCompletedAt),
    })
    .returning();

  if (!profile) throw new ApiError(409, "already_completed");
  return json(req, { state: await loadOnboardingState(user) });
});

export const OPTIONS = preflight;
