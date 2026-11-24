import { requireClerkUserId } from "@/lib/auth";
import { handler, json, preflight } from "@/lib/http";
import { loadOnboardingState } from "@/lib/onboarding/state";
import { ensureUser } from "@/lib/users";

/** GET /api/onboarding: the signed-in user's onboarding state. */
export const GET = handler("GET /api/onboarding", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  return json(req, { state: await loadOnboardingState(user) });
});

export const OPTIONS = preflight;
