import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { clientProfiles, craftsmanProfiles, jobs, reports } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { closeReport } from "../../actions";

export const dynamic = "force-dynamic";

const TARGETS = { craftsman: "ملف حرفي", job: "طلب", message: "رسالة", review: "تقييم", user: "مستخدم" } as const;
const REASONS = {
  fraud: "احتيال",
  abuse: "إساءة أو تهديد",
  inappropriate: "محتوى غير لائق",
  spam: "رسائل مزعجة",
  other: "سبب آخر",
} as const;

/** Open reports, oldest first, with a short description of what was reported. */
export default async function ReportsQueue() {
  await requireAdmin();
  const rows = await db
    .select({
      id: reports.id,
      targetType: reports.targetType,
      targetId: reports.targetId,
      reason: reports.reason,
      details: reports.details,
      createdAt: reports.createdAt,
      reporter: sql<string | null>`(select ${clientProfiles.firstName} || ' ' || ${clientProfiles.lastName} from ${clientProfiles} where ${clientProfiles.userId} = ${reports.reporterUserId})`,
      craftsmanName: sql<string | null>`(select ${craftsmanProfiles.firstName} || ' ' || ${craftsmanProfiles.lastName} from ${craftsmanProfiles} where ${craftsmanProfiles.id} = ${reports.targetId} or ${craftsmanProfiles.userId} = ${reports.targetId} limit 1)`,
      clientName: sql<string | null>`(select ${clientProfiles.firstName} || ' ' || ${clientProfiles.lastName} from ${clientProfiles} where ${clientProfiles.userId} = ${reports.targetId})`,
      jobText: sql<string | null>`(select left(${jobs.description}, 140) from ${jobs} where ${jobs.id} = ${reports.targetId})`,
    })
    .from(reports)
    .where(eq(reports.status, "open"))
    .orderBy(asc(reports.createdAt))
    .limit(100);

  return (
    <>
      <h2>البلاغات المفتوحة ({rows.length})</h2>
      {rows.length === 0 ? <p className="muted">لا توجد بلاغات مفتوحة.</p> : null}
      {rows.map((r) => (
        <div key={r.id} className="item">
          <div className="row">
            <span className="badge">{TARGETS[r.targetType]}</span>
            <strong>{REASONS[r.reason]}</strong>
            <span className="muted">
              {r.createdAt.toLocaleString("ar-DZ")} · المبلِّغ: {r.reporter ?? "—"}
            </span>
          </div>
          <div>{r.jobText ?? r.craftsmanName ?? r.clientName ?? <span className="muted">{r.targetId}</span>}</div>
          {r.details ? <div className="muted">«{r.details}»</div> : null}
          <div className="row">
            <form action={closeReport}>
              <input type="hidden" name="reportId" value={r.id} />
              <input type="hidden" name="status" value="resolved" />
              <button type="submit">تمت المعالجة</button>
            </form>
            <form action={closeReport}>
              <input type="hidden" name="reportId" value={r.id} />
              <input type="hidden" name="status" value="dismissed" />
              <button type="submit" className="secondary">
                تجاهل
              </button>
            </form>
          </div>
        </div>
      ))}
    </>
  );
}
