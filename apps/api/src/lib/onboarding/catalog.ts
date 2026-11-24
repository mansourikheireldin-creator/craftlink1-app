import { asc } from "drizzle-orm";
import { db } from "@/db";
import { communes, crafts } from "@/db/schema";
import type { Catalog } from "./craftsman-validation";

/** Crafts and communes as the app shows them (reference tables seeded by migration 0002). */
export async function loadCatalog() {
  const [craftRows, communeRows] = await db.batch([
    db
      .select({ slug: crafts.slug, nameAr: crafts.nameAr, nameFr: crafts.nameFr, nameEn: crafts.nameEn })
      .from(crafts)
      .orderBy(asc(crafts.sortOrder)),
    db
      .select({ slug: communes.slug, wilayaCode: communes.wilayaCode, nameAr: communes.nameAr, nameFr: communes.nameFr })
      .from(communes)
      .orderBy(asc(communes.nameFr)),
  ]);
  return { crafts: craftRows, communes: communeRows };
}

/** Slug sets for validating a submission against the reference tables. */
export async function loadCatalogSlugs(): Promise<Catalog> {
  const [craftRows, communeRows] = await db.batch([
    db.select({ slug: crafts.slug }).from(crafts),
    db.select({ slug: communes.slug }).from(communes),
  ]);
  return {
    crafts: new Set(craftRows.map((r) => r.slug)),
    communes: new Set(communeRows.map((r) => r.slug)),
  };
}
