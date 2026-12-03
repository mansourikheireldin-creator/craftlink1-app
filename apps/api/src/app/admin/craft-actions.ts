"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { craftsmanCrafts, crafts } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { normalizeOtherName, OTHER_SLUG, planOtherConversion, readCraftFields, slugFor } from "@/lib/craft-admin";

/** Matches no row; keeps `inArray` valid when a list is empty. */
const ZERO_UUID = "00000000-0000-0000-0000-000000000000";
const ids = (list: string[]) => (list.length ? list : [ZERO_UUID]);

/** Errors come back to the page as ?error=… so the admin sees them in Arabic. */
function fail(message: string): never {
  redirect(`/admin/crafts?error=${encodeURIComponent(message)}`);
}

function done(message: string): never {
  revalidatePath("/admin/crafts");
  redirect(`/admin/crafts?ok=${encodeURIComponent(message)}`);
}

async function craftSlugs(): Promise<Set<string>> {
  return new Set((await db.select({ slug: crafts.slug }).from(crafts)).map((r) => r.slug));
}

/** Adds a craft category (its slug comes from the English name and never changes). */
export async function createCraft(form: FormData) {
  await requireAdmin();
  const fields = readCraftFields(form);
  if (!fields.ok) fail(fields.error);
  const slug = slugFor(fields.value.nameEn, await craftSlugs());
  await db.insert(crafts).values({ slug, ...fields.value, active: true });
  done(`أضيفت الحرفة «${fields.value.nameAr}»`);
}

/** Edits names, order, icon and visibility. "Other" always stays visible. */
export async function updateCraft(form: FormData) {
  await requireAdmin();
  const slug = String(form.get("slug") ?? "");
  const fields = readCraftFields(form);
  if (!fields.ok) fail(fields.error);
  const active = slug === OTHER_SLUG || form.get("active") === "on";
  const [saved] = await db
    .update(crafts)
    .set({ ...fields.value, active })
    .where(eq(crafts.slug, slug))
    .returning({ slug: crafts.slug });
  if (!saved) fail("الحرفة غير موجودة");
  done(`حُفظت «${fields.value.nameAr}»`);
}

/**
 * Moves every craftsman who typed this "Other" name to a real craft, so they show up in that
 * category in search and job matching.
 */
export async function convertOtherName(form: FormData) {
  await requireAdmin();
  const name = normalizeOtherName(String(form.get("name") ?? ""));
  const target = String(form.get("target") ?? "");
  if (!name) fail("الاسم مفقود");
  if (!target || target === OTHER_SLUG || !(await craftSlugs()).has(target)) fail("اختر حرفة صحيحة");

  const others = (
    await db
      .select({ profileId: craftsmanCrafts.profileId, isPrimary: craftsmanCrafts.isPrimary, customName: craftsmanCrafts.customCraftName })
      .from(craftsmanCrafts)
      .where(eq(craftsmanCrafts.craftSlug, OTHER_SLUG))
  ).filter((r) => normalizeOtherName(r.customName ?? "") === name);
  if (others.length === 0) fail("لا يوجد حرفيون بهذا الاسم");

  const withTarget = new Set(
    (
      await db
        .select({ profileId: craftsmanCrafts.profileId })
        .from(craftsmanCrafts)
        .where(and(eq(craftsmanCrafts.craftSlug, target), inArray(craftsmanCrafts.profileId, others.map((r) => r.profileId))))
    ).map((r) => r.profileId),
  );
  const plan = planOtherConversion(others.map((r) => ({ ...r, hasTarget: withTarget.has(r.profileId) })));
  const isOther = eq(craftsmanCrafts.craftSlug, OTHER_SLUG);

  // neon-http runs a batch as one transaction. The "Other" row is deleted before the target row
  // becomes primary, so the one-primary-per-profile index never sees two.
  await db.batch([
    db
      .update(craftsmanCrafts)
      .set({ craftSlug: target, customCraftName: null })
      .where(and(isOther, inArray(craftsmanCrafts.profileId, ids(plan.move)))),
    db.delete(craftsmanCrafts).where(and(isOther, inArray(craftsmanCrafts.profileId, ids(plan.drop)))),
    db
      .update(craftsmanCrafts)
      .set({ isPrimary: true })
      .where(and(eq(craftsmanCrafts.craftSlug, target), inArray(craftsmanCrafts.profileId, ids(plan.promote)))),
  ]);
  done(`نُقل ${others.length} حرفي إلى الحرفة المختارة`);
}
