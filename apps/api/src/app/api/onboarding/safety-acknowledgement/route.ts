import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { clientProfiles } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { isMinor, loadOnboardingState, toOnboardingState } from "@/lib/onboarding/state";
import { ensureUser } from "@/lib/users";

/**
 * POST /api/onboarding/safety-acknowledgement  { acknowledged: true }
 * Records that a 15–17 year old client read the safety notice, and completes onboarding.
 * Idempotent once completed.
 */
export const POST = handler("POST /api/onboarding/safety-acknowledgement", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  // Client flow only: a user who switched to the craftsman role can't finish a stale client profile.
  if (user.role !== "client") throw new ApiError(409, "role_required");
  const body = (await readJson(req)) as { acknowledged?: unknown } | null;
  if (body?.acknowledged !== true) throw new ApiError(400, "acknowledgement_required");

  const profile = await db.query.clientProfiles.findFirst({
    where: eq(clientProfiles.userId, user.id),
  });
  if (!profile) throw new ApiError(409, "profile_required");
  if (profile.onboardingCompletedAt) return json(req, { state: toOnboardingState(user, profile) });
  if (!isMinor(profile.birthDate)) throw new ApiError(409, "not_required");

  const now = new Date();
  await db
    .update(clientProfiles)
    .set({ safetyNoticeAcknowledgedAt: now, onboardingCompletedAt: now, updatedAt: now })
    .where(and(eq(clientProfiles.id, profile.id), isNull(clientProfiles.onboardingCompletedAt)));

  return json(req, { state: await loadOnboardingState(user) });
});

export const OPTIONS = preflight;
