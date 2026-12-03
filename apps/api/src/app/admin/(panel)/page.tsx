import { count, eq, gte, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { craftsmanProfiles, jobs, offers, reports, reviews, users } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

const DAY = 24 * 60 * 60 * 1000;

/** count(*) overall, in the last 30 days and in the last 7 days, as one select. */
function periodCounts(at: PgColumn) {
  const now = Date.now();
  return {
    total: count(),
    last30: sql<number>`count(*) filter (where ${gte(at, new Date(now - 30 * DAY))})`.mapWith(Number),
    last7: sql<number>`count(*) filter (where ${gte(at, new Date(now - 7 * DAY))})`.mapWith(Number),
  };
}

/** Admin overview (Phase 13): activity counts, then the queues that need attention. */
export default async function AdminHome() {
  await requireAdmin();

  const [[s], [p], [o], [done], [c], [open], [pending], [openReports], [rv]] = await db.batch([
    db.select(periodCounts(users.createdAt)).from(users),
    db.select(periodCounts(jobs.createdAt)).from(jobs),
    db.select(periodCounts(offers.createdAt)).from(offers),
    // A completed job's updatedAt is when it was completed (nothing edits it afterwards).
    db.select(periodCounts(jobs.updatedAt)).from(jobs).where(eq(jobs.status, "completed")),
    db.select({ n: count() }).from(craftsmanProfiles),
    db.select({ n: count() }).from(jobs).where(eq(jobs.status, "open")),
    db.select({ n: count() }).from(craftsmanProfiles).where(eq(craftsmanProfiles.verificationStatus, "pending")),
    db.select({ n: count() }).from(reports).where(eq(reports.status, "open")),
    db.select({ n: count() }).from(reviews),
  ]);

  const activity = [
    ["التسجيلات", s],
    ["الطلبات المنشورة", p],
    ["العروض المرسلة", o],
    ["الأعمال المكتملة", done],
  ] as const;
  const queues = [
    ["الحرفيون", c?.n],
    ["طلبات مفتوحة", open?.n],
    ["توثيق بانتظار المراجعة", pending?.n],
    ["بلاغات مفتوحة", openReports?.n],
    ["التقييمات", rv?.n],
  ] as const;

  return (
    <>
      <h2>نظرة عامة</h2>
      <h3>النشاط</h3>
      <div className="cards">
        {activity.map(([label, row]) => (
          <div key={label} className="card">
            <div className="muted">{label}</div>
            <div className="stat">{row?.total ?? 0}</div>
            <div className="muted">
              آخر 7 أيام: <strong>{row?.last7 ?? 0}</strong> · آخر 30 يومًا: <strong>{row?.last30 ?? 0}</strong>
            </div>
          </div>
        ))}
      </div>
      <h3>للمتابعة</h3>
      <div className="cards">
        {queues.map(([label, n]) => (
          <div key={label} className="card">
            <div className="stat">{n ?? 0}</div>
            <div className="muted">{label}</div>
          </div>
        ))}
      </div>
    </>
  );
}
