import { desc, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { clientProfiles, craftsmanProfiles, users } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { unbanUser } from "../../actions";

export const dynamic = "force-dynamic";

/** Accounts banned by an admin, newest first, with unbanning (Phase 12). */
export default async function BannedUsers() {
  await requireAdmin();
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      bannedAt: users.bannedAt,
      name: sql<string | null>`coalesce(
        (select ${craftsmanProfiles.firstName} || ' ' || ${craftsmanProfiles.lastName} from ${craftsmanProfiles} where ${craftsmanProfiles.userId} = ${users.id}),
        (select ${clientProfiles.firstName} || ' ' || ${clientProfiles.lastName} from ${clientProfiles} where ${clientProfiles.userId} = ${users.id})
      )`,
    })
    .from(users)
    .where(isNotNull(users.bannedAt))
    .orderBy(desc(users.bannedAt))
    .limit(200);

  return (
    <>
      <h2>الحسابات المحظورة ({rows.length})</h2>
      {rows.length === 0 ? <p className="muted">لا توجد حسابات محظورة.</p> : null}
      {rows.map((u) => (
        <div key={u.id} className="item">
          <div className="row">
            <strong>{u.name ?? "—"}</strong>
            <span className="muted">
              {u.email ?? ""} · منذ {u.bannedAt?.toLocaleDateString("ar-DZ")}
            </span>
          </div>
          <form action={unbanUser}>
            <input type="hidden" name="userId" value={u.id} />
            <button type="submit" className="secondary">
              إلغاء الحظر
            </button>
          </form>
        </div>
      ))}
    </>
  );
}
