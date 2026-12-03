import { and, desc, ilike, isNotNull, or, sql, type SQL } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { clientProfiles, craftsmanProfiles, users } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { banUser, unbanUser } from "../../actions";

export const dynamic = "force-dynamic";

const ROLE_LABELS = { client: "عميل", craftsman: "حرفي" } as const;

/** Phase 11/12: every account (search by name or email), banned ones filterable, with ban / unban. */
export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; banned?: string }> }) {
  await requireAdmin();
  const { q = "", banned } = await searchParams;
  const query = q.trim().slice(0, 80);
  const onlyBanned = banned === "1";

  const craftsmanName = sql<string | null>`(select ${craftsmanProfiles.firstName} || ' ' || ${craftsmanProfiles.lastName} from ${craftsmanProfiles} where ${craftsmanProfiles.userId} = ${users.id})`;
  const clientName = sql<string | null>`(select ${clientProfiles.firstName} || ' ' || ${clientProfiles.lastName} from ${clientProfiles} where ${clientProfiles.userId} = ${users.id})`;

  const filters: SQL[] = [];
  if (onlyBanned) filters.push(isNotNull(users.bannedAt));
  if (query) {
    // Escape LIKE wildcards so the search text is matched literally.
    const pattern = `%${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    filters.push(
      or(
        ilike(users.email, pattern),
        sql`coalesce(${craftsmanName}, '') ilike ${pattern}`,
        sql`coalesce(${clientName}, '') ilike ${pattern}`,
      )!,
    );
  }

  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      role: users.role,
      bannedAt: users.bannedAt,
      createdAt: users.createdAt,
      craftsmanName,
      clientName,
    })
    .from(users)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(onlyBanned ? desc(users.bannedAt) : desc(users.createdAt))
    .limit(100);

  return (
    <>
      <h2>المستخدمون</h2>
      <form className="row" method="get">
        <input type="text" name="q" defaultValue={query} placeholder="بحث بالاسم أو البريد" />
        {onlyBanned ? <input type="hidden" name="banned" value="1" /> : null}
        <button type="submit" className="secondary">
          بحث
        </button>
      </form>
      <div className="row tabs">
        <Link href={query ? `/admin/users?q=${encodeURIComponent(query)}` : "/admin/users"} className={onlyBanned ? "" : "active"}>
          الكل
        </Link>
        <Link href={`/admin/users?banned=1${query ? `&q=${encodeURIComponent(query)}` : ""}`} className={onlyBanned ? "active" : ""}>
          المحظورون
        </Link>
      </div>
      <p className="muted">{rows.length} حساب (الحد الأقصى 100).</p>
      {rows.map((u) => (
        <div key={u.id} className="item">
          <div className="row">
            <strong>{u.craftsmanName ?? u.clientName ?? "—"}</strong>
            {u.craftsmanName ? <span className="badge">حرفي</span> : null}
            {u.clientName ? <span className="badge">عميل</span> : null}
            {u.role ? <span className="muted">النمط الحالي: {ROLE_LABELS[u.role]}</span> : null}
            {u.bannedAt ? <span className="badge danger">محظور منذ {u.bannedAt.toLocaleDateString("ar-DZ")}</span> : null}
            <span className="muted">
              {u.email ?? ""} · انضم {u.createdAt.toLocaleDateString("ar-DZ")}
            </span>
          </div>
          {u.bannedAt ? (
            <form action={unbanUser}>
              <input type="hidden" name="userId" value={u.id} />
              <button type="submit" className="secondary">
                إلغاء الحظر
              </button>
            </form>
          ) : (
            <details>
              <summary className="muted">حظر الحساب</summary>
              <form action={banUser} className="row">
                <input type="hidden" name="userId" value={u.id} />
                <span className="muted">لن يتمكن من الدخول، ويختفي من البحث والطلبات.</span>
                <button type="submit" className="danger">
                  تأكيد الحظر
                </button>
              </form>
            </details>
          )}
        </div>
      ))}
    </>
  );
}
