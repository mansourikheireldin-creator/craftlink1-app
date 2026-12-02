import "server-only";
import { createHmac } from "node:crypto";
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

/**
 * Admin panel access (Phase 11). An admin is a Clerk user with publicMetadata.role === "admin",
 * set from the Clerk dashboard or API — never from the app. Every admin page AND every admin
 * action checks it on the server.
 */
export async function requireAdmin(): Promise<{ clerkId: string }> {
  const { userId } = await auth();
  if (!userId) redirect("/admin/sign-in");
  const user = await currentUser();
  if ((user?.publicMetadata as { role?: unknown } | undefined)?.role !== "admin") {
    throw new Error("forbidden");
  }
  return { clerkId: userId };
}

/** Whether the signed-in web user is an admin (for showing the "not allowed" page). */
export async function isAdmin(): Promise<boolean | null> {
  const { userId } = await auth();
  if (!userId) return null;
  const user = await currentUser();
  return (user?.publicMetadata as { role?: unknown } | undefined)?.role === "admin";
}

/**
 * A short-lived URL for a PRIVATE ImageKit file (certificates). ImageKit's signed-URL scheme:
 * signature = HMAC-SHA1(privateKey, <url without endpoint> + <expiry>), sent as ik-t / ik-s.
 */
export function signedImageUrl(filePath: string, ttlSeconds = 600): string | null {
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  const endpoint = process.env.IMAGEKIT_URL_ENDPOINT?.replace(/\/+$/, "");
  if (!privateKey || !endpoint) return null;
  const path = filePath.replace(/^\/+/, "");
  const expiry = Math.floor(Date.now() / 1000) + ttlSeconds;
  const signature = createHmac("sha1", privateKey).update(path + String(expiry)).digest("hex");
  return `${endpoint}/${path}?ik-t=${expiry}&ik-s=${signature}`;
}
