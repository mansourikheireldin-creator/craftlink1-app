import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { clientProfiles, craftsmanProfiles, reviews } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

/** Phase 11: the latest reviews (read-only), low ratings highlighted. */
export default async function ReviewsPage() {
  await requireAdmin();
  const rows = await db
    .select({
      id: reviews.id,
      rating: reviews.rating,
      comment: reviews.comment,
      createdAt: reviews.createdAt,
      craftsman: sql<string>`${craftsmanProfiles.firstName} || ' ' || ${craftsmanProfiles.lastName}`,
      client: sql<string | null>`(select ${clientProfiles.firstName} || ' ' || ${clientProfiles.lastName} from ${clientProfiles} where ${clientProfiles.userId} = ${reviews.clientUserId})`,
    })
    .from(reviews)
    .innerJoin(craftsmanProfiles, eq(craftsmanProfiles.id, reviews.craftsmanProfileId))
    .orderBy(desc(reviews.createdAt))
    .limit(100);

  return (
    <>
      <h2>التقييمات</h2>
      <p className="muted">آخر {rows.length} تقييم (الحد الأقصى 100).</p>
      {rows.length === 0 ? <p className="muted">لا توجد تقييمات بعد.</p> : null}
      {rows.map((r) => (
        <div key={r.id} className={`item ${r.rating <= 2 ? "low" : ""}`}>
          <div className="row">
            <span className="stars" aria-label={`${r.rating} من 5`}>
              {"★".repeat(r.rating)}
              {"☆".repeat(5 - r.rating)}
            </span>
            <strong>{r.craftsman}</strong>
            <span className="muted">
              من {r.client ?? "حساب محذوف"} · {r.createdAt.toLocaleDateString("ar-DZ")}
            </span>
          </div>
          {r.comment ? <p className="clip">{r.comment}</p> : null}
        </div>
      ))}
    </>
  );
}
