import { eq } from "drizzle-orm";
import { db } from "@/db";
import { craftsmanProfiles } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { loadOnboardingState } from "@/lib/onboarding/state";
import { ensureUser } from "@/lib/users";

/**
 * PUT /api/craftsman/availability  { availableNow: boolean }
 * The dashboard's "متاح الآن" switch. Only for a craftsman who finished onboarding; it changes
 * nothing else on the profile.
 */
export const PUT = handler("PUT /api/craftsman/availability", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  if (user.role !== "craftsman") throw new ApiError(403, "forbidden");

  const body = (await readJson(req)) as { availableNow?: unknown } | null;
  if (typeof body?.availableNow !== "boolean") throw new ApiError(400, "invalid_body");

  const [updated] = await db
    .update(craftsmanProfiles)
    .set({ availableNow: body.availableNow, updatedAt: new Date() })
    .where(eq(craftsmanProfiles.userId, user.id))
    .returning({ id: craftsmanProfiles.id });
  if (!updated) throw new ApiError(409, "profile_required");

  return json(req, { state: await loadOnboardingState(user) });
});

export const OPTIONS = preflight;
