import { eq } from "drizzle-orm";
import { db } from "@/db";
import { clientProfiles, craftsmanProfiles, USER_ROLES, users, type UserRole } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { planModeSwitch } from "@/lib/onboarding/mode";
import { loadOnboardingState } from "@/lib/onboarding/state";
import { ensureUser } from "@/lib/users";

/**
 * PUT /api/account/mode  { role: "client" | "craftsman" }
 * Switches the active mode of an account that finished sign-up (Phase 5). Switching to
 * craftsman without a craftsman profile starts the craftsman sign-up ("become a craftsman").
 */
export const PUT = handler("PUT /api/account/mode", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const body = (await readJson(req)) as { role?: unknown } | null;
  const role = body?.role as UserRole;
  if (!USER_ROLES.includes(role)) throw new ApiError(400, "invalid_role");

  const [client, craftsman] = await Promise.all([
    db.query.clientProfiles.findFirst({ where: eq(clientProfiles.userId, user.id) }),
    db.query.craftsmanProfiles.findFirst({
      where: eq(craftsmanProfiles.userId, user.id),
      columns: { firstName: true, lastName: true, birthDate: true },
    }),
  ]);

  const plan = planModeSwitch(role, {
    clientDone: !!client?.onboardingCompletedAt,
    clientBirthDate: client?.birthDate ?? null,
    hasCraftsman: !!craftsman,
  });
  if (plan.kind === "error") throw new ApiError(plan.status, plan.code);

  const now = new Date();
  const setRole = db.update(users).set({ role, updatedAt: now }).where(eq(users.id, user.id));

  if (plan.kind === "create_client" && craftsman) {
    // An adult craftsman: the client profile reuses their name and birth date (no safety notice).
    const fields = {
      firstName: craftsman.firstName,
      lastName: craftsman.lastName,
      birthDate: craftsman.birthDate,
      onboardingCompletedAt: now,
      updatedAt: now,
    };
    await db.batch([
      db
        .insert(clientProfiles)
        .values({ userId: user.id, publicPhone: null, showPublicPhone: false, ...fields })
        .onConflictDoUpdate({ target: clientProfiles.userId, set: fields }),
      setRole,
    ]);
  } else {
    await setRole;
  }

  return json(req, { state: await loadOnboardingState({ ...user, role }) });
});

export const OPTIONS = preflight;
