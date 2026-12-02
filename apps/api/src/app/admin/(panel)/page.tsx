import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { craftsmanProfiles, jobs, reports, reviews, users } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

/** Admin overview: a few live counts. */
export default async function AdminHome() {
  await requireAdmin();
  const [[u], [c], [open], [pending], [openReports], [rv]] = await db.batch([
    db.select({ n: count() }).from(users),
    db.select({ n: count() }).from(craftsmanProfiles),
    db.select({ n: count() }).from(jobs).where(eq(jobs.status, "open")),
    db.select({ n: count() }).from(craftsmanProfiles).where(eq(craftsmanProfiles.verificationStatus, "pending")),
    db.select({ n: count() }).from(reports).where(eq(reports.status, "open")),
    db.select({ n: count() }).from(reviews),
  ]);
  const stats = [
    ["المستخدمون", u?.n],
    ["الحرفيون", c?.n],
    ["طلبات مفتوحة", open?.n],
    ["توثيق بانتظار المراجعة", pending?.n],
    ["بلاغات مفتوحة", openReports?.n],
    ["التقييمات", rv?.n],
  ] as const;
  return (
    <>
      <h2>نظرة عامة</h2>
      <div className="cards">
        {stats.map(([label, n]) => (
          <div key={label} className="card">
            <div className="stat">{n ?? 0}</div>
            <div className="muted">{label}</div>
          </div>
        ))}
      </div>
    </>
  );
}
