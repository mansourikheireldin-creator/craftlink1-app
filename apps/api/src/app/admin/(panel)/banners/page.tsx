import { asc, desc } from "drizzle-orm";
import { db } from "@/db";
import { banners, type BannerLanguage } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { bannerStatus, toAlgiersDate, type BannerStatus } from "@/lib/banners";
import { createBanner, deleteBanner, updateBanner } from "../../banner-actions";

export const dynamic = "force-dynamic";

const LANGUAGE_LABELS: Record<BannerLanguage, string> = { all: "كل اللغات", ar: "العربية", fr: "الفرنسية", en: "الإنجليزية" };
const STATUS_LABELS: Record<BannerStatus, string> = { live: "يظهر الآن", scheduled: "مجدول", ended: "انتهى", hidden: "مخفي" };

function thumb(path: string): string | null {
  const endpoint = process.env.IMAGEKIT_URL_ENDPOINT?.replace(/\/+$/, "");
  return endpoint ? `${endpoint}${encodeURI(path)}?tr=w-480,h-240,fo-auto` : null;
}

function LanguageSelect({ value }: { value: BannerLanguage }) {
  return (
    <select name="language" defaultValue={value}>
      {Object.entries(LANGUAGE_LABELS).map(([key, label]) => (
        <option key={key} value={key}>
          {label}
        </option>
      ))}
    </select>
  );
}

/** Phase 11: home-screen banners — upload, link, language, dates, order, visibility. */
export default async function BannersPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requireAdmin();
  const { error, ok } = await searchParams;
  const rows = await db.select().from(banners).orderBy(desc(banners.active), asc(banners.sortOrder), desc(banners.createdAt));
  const today = toAlgiersDate(new Date());

  return (
    <>
      <h2>البانرات</h2>
      {error ? <p className="alert error">{error}</p> : null}
      {ok ? <p className="alert ok">{ok}</p> : null}

      <h3>إضافة بانر</h3>
      <form action={createBanner} className="item">
        <p className="muted">
          صورة عرضية بنسبة 2:1 (مثلًا 1200×600)، JPG أو PNG أو WebP، حتى 3.5 ميغابايت. تظهر في أعلى الصفحة الرئيسية للعملاء.
        </p>
        <input type="file" name="image" accept="image/jpeg,image/png,image/webp" required />
        <div className="row">
          <label className="field">
            الرابط (اختياري)
            <input type="text" name="linkUrl" placeholder="https://… أو /search?craft=plumber" dir="ltr" />
          </label>
          <label className="field">
            اللغة
            <LanguageSelect value="all" />
          </label>
          <label className="field">
            من
            <input type="date" name="startsAt" defaultValue={today} required />
          </label>
          <label className="field">
            إلى (اختياري)
            <input type="date" name="endsAt" />
          </label>
          <label className="field">
            الترتيب
            <input type="number" name="sortOrder" min={0} max={999} defaultValue={rows.length + 1} />
          </label>
        </div>
        <div>
          <button type="submit">رفع وإضافة</button>
        </div>
      </form>

      <h3>كل البانرات ({rows.length})</h3>
      {rows.length === 0 ? <p className="muted">لا توجد بانرات بعد.</p> : null}
      {rows.map((b) => {
        const status = bannerStatus(b);
        const src = thumb(b.imagePath);
        return (
          <div key={b.id} className={`item ${status === "live" ? "" : "inactive"}`}>
            <div className="row">
              {src ? (
                // eslint-disable-next-line @next/next/no-img-element -- admin-only thumbnail from ImageKit
                <img src={src} alt="" width={240} height={120} className="banner-thumb" />
              ) : null}
              <span className={`badge ${status === "live" ? "" : "warn"}`}>{STATUS_LABELS[status]}</span>
              {b.linkUrl ? (
                <span className="muted" dir="ltr">
                  {b.linkUrl}
                </span>
              ) : (
                <span className="muted">بدون رابط</span>
              )}
            </div>
            <form action={updateBanner} className="row">
              <input type="hidden" name="id" value={b.id} />
              <label className="field">
                الرابط
                <input type="text" name="linkUrl" defaultValue={b.linkUrl ?? ""} dir="ltr" />
              </label>
              <label className="field">
                اللغة
                <LanguageSelect value={b.language} />
              </label>
              <label className="field">
                من
                <input type="date" name="startsAt" defaultValue={toAlgiersDate(b.startsAt)} required />
              </label>
              <label className="field">
                إلى
                <input type="date" name="endsAt" defaultValue={b.endsAt ? toAlgiersDate(b.endsAt) : ""} />
              </label>
              <label className="field">
                الترتيب
                <input type="number" name="sortOrder" min={0} max={999} defaultValue={b.sortOrder} />
              </label>
              <label className="row">
                <input type="checkbox" name="active" defaultChecked={b.active} />
                ظاهر
              </label>
              <button type="submit" className="secondary">
                حفظ
              </button>
            </form>
            <details>
              <summary className="muted">حذف البانر</summary>
              <form action={deleteBanner} className="row">
                <input type="hidden" name="id" value={b.id} />
                <span className="muted">سيُحذف البانر وصورته نهائيًا.</span>
                <button type="submit" className="danger">
                  تأكيد الحذف
                </button>
              </form>
            </details>
          </div>
        );
      })}
    </>
  );
}
