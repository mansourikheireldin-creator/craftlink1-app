import { desc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { clientProfiles, communes, crafts, JOB_STATUSES, jobs, offers } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { cancelJobAsAdmin } from "../../actions";

export const dynamic = "force-dynamic";

const STATUS_LABELS: Record<(typeof JOB_STATUSES)[number], string> = {
  open: "مفتوح",
  in_progress: "قيد التنفيذ",
  completed: "مكتمل",
  cancelled: "ملغى",
};

/** Phase 11: the latest requests, filterable by status, with cancelling. */
export default async function JobsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const { status } = await searchParams;
  const filter = JOB_STATUSES.find((s) => s === status);

  const rows = await db
    .select({
      id: jobs.id,
      description: jobs.description,
      status: jobs.status,
      urgency: jobs.urgency,
      createdAt: jobs.createdAt,
      craft: crafts.nameAr,
      commune: communes.nameAr,
      client: sql<string | null>`(select ${clientProfiles.firstName} || ' ' || ${clientProfiles.lastName} from ${clientProfiles} where ${clientProfiles.userId} = ${jobs.clientUserId})`,
      offerCount: sql<number>`(select count(*)::int from ${offers} where ${offers.jobId} = ${jobs.id})`,
    })
    .from(jobs)
    .innerJoin(crafts, eq(crafts.slug, jobs.craftSlug))
    .innerJoin(communes, eq(communes.slug, jobs.communeSlug))
    .where(filter ? eq(jobs.status, filter) : undefined)
    .orderBy(desc(jobs.createdAt))
    .limit(100);

  return (
    <>
      <h2>الطلبات</h2>
      <div className="row tabs">
        <Link href="/admin/jobs" className={filter ? "" : "active"}>
          الكل
        </Link>
        {JOB_STATUSES.map((s) => (
          <Link key={s} href={`/admin/jobs?status=${s}`} className={filter === s ? "active" : ""}>
            {STATUS_LABELS[s]}
          </Link>
        ))}
      </div>
      <p className="muted">آخر {rows.length} طلب (الحد الأقصى 100).</p>
      {rows.map((j) => (
        <div key={j.id} className="item">
          <div className="row">
            <strong>
              {j.craft} · {j.commune}
            </strong>
            <span className="badge">{STATUS_LABELS[j.status]}</span>
            {j.urgency === "urgent" ? <span className="badge warn">مستعجل</span> : null}
            <span className="muted">
              {j.client ?? "—"} · {j.offerCount} عرض · {j.createdAt.toLocaleDateString("ar-DZ")}
            </span>
          </div>
          <p className="clip">{j.description}</p>
          {j.status === "open" || j.status === "in_progress" ? (
            <details>
              <summary className="muted">إلغاء الطلب</summary>
              <form action={cancelJobAsAdmin} className="row">
                <input type="hidden" name="jobId" value={j.id} />
                <span className="muted">سيختفي الطلب من قوائم الحرفيين وتُرفض العروض المعلقة.</span>
                <button type="submit" className="danger">
                  تأكيد الإلغاء
                </button>
              </form>
            </details>
          ) : null}
        </div>
      ))}
    </>
  );
}
