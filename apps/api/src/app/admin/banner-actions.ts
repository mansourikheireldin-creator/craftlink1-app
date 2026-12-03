"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { banners } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { BANNER_FOLDER, bannerFileProblem, readBannerFields } from "@/lib/banners";
import { deleteImageFile, uploadServerImage, type StoredImage } from "@/lib/imagekit";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(message: string): never {
  redirect(`/admin/banners?error=${encodeURIComponent(message)}`);
}

function done(message: string): never {
  revalidatePath("/admin/banners");
  redirect(`/admin/banners?ok=${encodeURIComponent(message)}`);
}

function bannerId(form: FormData): string {
  const id = form.get("id");
  if (typeof id !== "string" || !UUID_PATTERN.test(id)) fail("بانر غير موجود");
  return id;
}

/** Uploads the image to ImageKit (/banners) and saves the banner. */
export async function createBanner(form: FormData) {
  await requireAdmin();
  const file = form.get("image");
  const problem = bannerFileProblem(file);
  if (problem) fail(problem);
  const fields = readBannerFields(form);
  if (!fields.ok) fail(fields.error);

  let image: StoredImage | null = null;
  try {
    image = await uploadServerImage(file as File, BANNER_FOLDER);
  } catch (err) {
    console.error("[admin] banner upload failed", err);
  }
  if (!image) fail("تعذّر رفع الصورة، حاول مرة أخرى");
  try {
    await db.insert(banners).values({ ...fields.value, imageFileId: image.fileId, imagePath: image.filePath, active: true });
  } catch (err) {
    // Don't leave an orphan file in ImageKit.
    await deleteImageFile(image.fileId).catch(() => undefined);
    throw err;
  }
  done("أضيف البانر");
}

/** Edits link, language, dates, order and visibility (the image stays; upload a new banner to change it). */
export async function updateBanner(form: FormData) {
  await requireAdmin();
  const id = bannerId(form);
  const fields = readBannerFields(form);
  if (!fields.ok) fail(fields.error);
  const [saved] = await db
    .update(banners)
    .set({ ...fields.value, active: form.get("active") === "on" })
    .where(eq(banners.id, id))
    .returning({ id: banners.id });
  if (!saved) fail("بانر غير موجود");
  done("حُفظ البانر");
}

/** Deletes the banner and its image. */
export async function deleteBanner(form: FormData) {
  await requireAdmin();
  const id = bannerId(form);
  const [removed] = await db.delete(banners).where(eq(banners.id, id)).returning({ fileId: banners.imageFileId });
  if (!removed) fail("بانر غير موجود");
  await deleteImageFile(removed.fileId).catch((err) => console.error("[admin] banner image delete failed", err));
  done("حُذف البانر");
}
