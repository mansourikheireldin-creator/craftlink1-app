import { eq } from "drizzle-orm";
import { db } from "@/db";
import { clientProfiles, craftsmanProfiles, USER_ROLES, users, type UserRole } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { loadOnboardingState } from "@/lib/onboarding/state";
import { ensureUser } from "@/lib/users";

/**
 * PUT /api/onboarding/role  { role: "client" | "craftsman" }
 * Saves the role picked on the first onboarding screen. The role can still be changed while
 * onboarding is unfinished, but not once either flow has completed.
 * Idempotent: repeating the call leaves the same row.
 */
export const PUT = handler("PUT /api/onboarding/role", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const body = (await readJson(req)) as { role?: unknown } | null;
  const role = body?.role;
  if (!USER_ROLES.includes(role as UserRole)) throw new ApiError(400, "invalid_role");

  const [clientProfile, craftsmanProfile] = await Promise.all([
    db.query.clientProfiles.findFirst({
      where: eq(clientProfiles.userId, user.id),
      columns: { onboardingCompletedAt: true },
    }),
    db.query.craftsmanProfiles.findFirst({
      where: eq(craftsmanProfiles.userId, user.id),
      columns: { id: true },
    }),
  ]);
  if (clientProfile?.onboardingCompletedAt || craftsmanProfile) throw new ApiError(409, "already_completed");

  const [updated] = await db
    .update(users)
    .set({ role: role as UserRole, updatedAt: new Date() })
    .where(eq(users.id, user.id))
    .returning();

  return json(req, { state: await loadOnboardingState(updated ?? user) });
});

export const OPTIONS = preflight;
