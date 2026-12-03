import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { craftsmanCrafts, crafts } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { normalizeOtherName, OTHER_SLUG } from "@/lib/craft-admin";
import { CRAFT_ICON_CHOICES } from "@/lib/craft-icons";
import { convertOtherName, createCraft, updateCraft } from "../../craft-actions";

export const dynamic = "force-dynamic";

function IconSelect({ value }: { value: string | null }) {
  return (
    <select name="icon" defaultValue={value ?? ""}>
      <option value="">حسب الحرفة / عامة</option>
      {Object.entries(CRAFT_ICON_CHOICES).map(([key, label]) => (
        <option key={key} value={key}>
          {label}
        </option>
      ))}
    </select>
  );
}

/** Phase 11: craft categories (names, order, icon, visible) and "Other" names to turn into categories. */
export default async function CraftsPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requireAdmin();
  const { error, ok } = await searchParams;

  const [rows, otherRows] = await Promise.all([
    db
      .select({
        slug: crafts.slug,
        nameAr: crafts.nameAr,
        nameFr: crafts.nameFr,
        nameEn: crafts.nameEn,
        sortOrder: crafts.sortOrder,
        active: crafts.active,
        icon: crafts.icon,
        craftsmen: sql<number>`(select count(*)::int from ${craftsmanCrafts} where ${craftsmanCrafts.craftSlug} = ${crafts.slug})`,
      })
      .from(crafts)
      .orderBy(asc(crafts.sortOrder), asc(crafts.slug)),
    db
      .select({ name: craftsmanCrafts.customCraftName })
      .from(craftsmanCrafts)
      .where(eq(craftsmanCrafts.craftSlug, OTHER_SLUG)),
  ]);

  // Group the typed "Other" names (spelling variants together), most common first.
  const groups = new Map<string, { label: string; count: number }>();
  for (const { name } of otherRows) {
    if (!name) continue;
    const key = normalizeOtherName(name);
    const group = groups.get(key) ?? { label: name.trim(), count: 0 };
    group.count += 1;
    groups.set(key, group);
  }
  const otherNames = [...groups.values()].sort((a, b) => b.count - a.count);
  const targets = rows.filter((r) => r.slug !== OTHER_SLUG);

  return (
    <>
      <h2>الحرف</h2>
      {error ? <p className="alert error">{error}</p> : null}
      {ok ? <p className="alert ok">{ok}</p> : null}

      <h3>إضافة حرفة</h3>
      <form action={createCraft} className="item craft-form">
        <input type="text" name="nameAr" placeholder="الاسم بالعربية" required maxLength={60} />
        <input type="text" name="nameFr" placeholder="Nom en français" required maxLength={60} dir="ltr" />
        <input type="text" name="nameEn" placeholder="English name" required maxLength={60} dir="ltr" />
        <input type="number" name="sortOrder" placeholder="الترتيب" min={0} max={999} defaultValue={rows.length + 1} />
        <IconSelect value={null} />
        <button type="submit">إضافة</button>
      </form>

      <h3>«أخرى»: أسماء كتبها الحرفيون ({otherNames.length})</h3>
      <p className="muted">
        انقل الحرفيين الذين كتبوا نفس الاسم إلى حرفة موجودة. لحرفة جديدة، أضفها أولًا من النموذج أعلاه ثم انقلهم إليها.
      </p>
      {otherNames.length === 0 ? <p className="muted">لا توجد أسماء حاليًا.</p> : null}
      {otherNames.map((g) => (
        <form key={g.label} action={convertOtherName} className="item row">
          <strong>{g.label}</strong>
          <span className="badge">{g.count} حرفي</span>
          <input type="hidden" name="name" value={g.label} />
          <select name="target" required defaultValue="">
            <option value="" disabled>
              اختر الحرفة
            </option>
            {targets.map((t) => (
              <option key={t.slug} value={t.slug}>
                {t.nameAr}
                {t.active ? "" : " (مخفية)"}
              </option>
            ))}
          </select>
          <button type="submit" className="secondary">
            نقل
          </button>
        </form>
      ))}

      <h3>كل الحرف ({rows.length})</h3>
      <p className="muted">الحرفة المخفية لا تظهر في التطبيق للتسجيلات والطلبات الجديدة، ويحتفظ بها الحرفيون المسجلون بها.</p>
      {rows.map((c) => (
        <form key={c.slug} action={updateCraft} className={`item craft-form ${c.active ? "" : "inactive"}`}>
          <input type="hidden" name="slug" value={c.slug} />
          <span className="muted" dir="ltr">
            {c.slug} · {c.craftsmen} حرفي
          </span>
          <input type="text" name="nameAr" defaultValue={c.nameAr} required maxLength={60} />
          <input type="text" name="nameFr" defaultValue={c.nameFr} required maxLength={60} dir="ltr" />
          <input type="text" name="nameEn" defaultValue={c.nameEn} required maxLength={60} dir="ltr" />
          <input type="number" name="sortOrder" defaultValue={c.sortOrder} min={0} max={999} />
          <IconSelect value={c.icon} />
          <label className="row">
            <input type="checkbox" name="active" defaultChecked={c.active} disabled={c.slug === OTHER_SLUG} />
            ظاهرة
          </label>
          <button type="submit" className="secondary">
            حفظ
          </button>
        </form>
      ))}
    </>
  );
}
