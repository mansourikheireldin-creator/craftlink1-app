import { and, asc, desc, eq, gt, inArray, isNull, lte, or } from "drizzle-orm";
import { db } from "@/db";
import { banners } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { bannerLanguagesFor } from "@/lib/banners";
import { handler, json, preflight } from "@/lib/http";

/**
 * GET /api/banners?lang=ar
 * Banners showing right now for the app's language (plus "all"), in admin order. At most 5.
 */
export const GET = handler("GET /api/banners", async (req) => {
  await requireClerkUserId(req);
  const lang = new URL(req.url).searchParams.get("lang");
  const now = new Date();
  const rows = await db
    .select({ id: banners.id, imagePath: banners.imagePath, linkUrl: banners.linkUrl })
    .from(banners)
    .where(
      and(
        eq(banners.active, true),
        inArray(banners.language, bannerLanguagesFor(lang)),
        lte(banners.startsAt, now),
        or(isNull(banners.endsAt), gt(banners.endsAt, now)),
      ),
    )
    .orderBy(asc(banners.sortOrder), desc(banners.createdAt))
    .limit(5);
  return json(req, { banners: rows });
});

export const OPTIONS = preflight;
