import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { clientProfiles, craftsmanProfiles, jobs, reports, users } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { banUser, cancelJobAsAdmin, closeReport } from "../../actions";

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
      // The account behind the report: the craftsman, the user, or the request's client.
      targetUserId: sql<string | null>`coalesce(
        (select ${craftsmanProfiles.userId} from ${craftsmanProfiles} where ${craftsmanProfiles.id} = ${reports.targetId}),
        (select ${users.id} from ${users} where ${users.id} = ${reports.targetId}),
        (select ${jobs.clientUserId} from ${jobs} where ${jobs.id} = ${reports.targetId})
      )`,
      targetBanned: sql<boolean>`exists (select 1 from ${users} where ${users.bannedAt} is not null and ${users.id} = coalesce(
        (select ${craftsmanProfiles.userId} from ${craftsmanProfiles} where ${craftsmanProfiles.id} = ${reports.targetId}),
        ${reports.targetId},
        (select ${jobs.clientUserId} from ${jobs} where ${jobs.id} = ${reports.targetId})))`,
      jobStatus: sql<string | null>`(select ${jobs.status} from ${jobs} where ${jobs.id} = ${reports.targetId})`,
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
            {r.targetType === "job" && (r.jobStatus === "open" || r.jobStatus === "in_progress") ? (
              <form action={cancelJobAsAdmin}>
                <input type="hidden" name="jobId" value={r.targetId} />
                <button type="submit" className="danger">
                  إلغاء الطلب
                </button>
              </form>
            ) : null}
            {r.targetUserId && !r.targetBanned ? (
              <form action={banUser}>
                <input type="hidden" name="userId" value={r.targetUserId} />
                <button type="submit" className="danger">
                  حظر الحساب من المنصة
                </button>
              </form>
            ) : r.targetBanned ? (
              <span className="badge">الحساب محظور</span>
            ) : null}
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
