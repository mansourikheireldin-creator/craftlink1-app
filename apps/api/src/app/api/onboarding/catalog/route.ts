import { requireClerkUserId } from "@/lib/auth";
import { handler, json, preflight } from "@/lib/http";
import { loadCatalog } from "@/lib/onboarding/catalog";

/** GET /api/onboarding/catalog: crafts and communes for the craftsman onboarding screens. */
export const GET = handler("GET /api/onboarding/catalog", async (req) => {
  await requireClerkUserId(req);
  return json(req, await loadCatalog());
});

export const OPTIONS = preflight;
