import { createHmac, randomUUID } from "node:crypto";
import { ApiError } from "./http";

/**
 * ImageKit, server side. The app uploads photos straight to ImageKit with short-lived parameters
 * signed here; the private key never leaves the server. Postgres stores only the fileId and path.
 */

/** Signed parameters are valid for this long (ImageKit allows at most one hour). */
const AUTH_TTL_SECONDS = 30 * 60;
const API_BASE = "https://api.imagekit.io/v1";

function config() {
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  const publicKey = process.env.IMAGEKIT_PUBLIC_KEY;
  const urlEndpoint = process.env.IMAGEKIT_URL_ENDPOINT;
  if (!privateKey || !publicKey || !urlEndpoint) {
    console.error("[api] ImageKit is not configured: set IMAGEKIT_PRIVATE_KEY, IMAGEKIT_PUBLIC_KEY, IMAGEKIT_URL_ENDPOINT");
    throw new ApiError(503, "uploads_unavailable");
  }
  return { privateKey, publicKey, urlEndpoint };
}

/** Every user uploads into their own folder, so a stored path can be checked against its owner. */
export function userFolder(userId: string): string {
  return `/craftsmen/${userId}`;
}

export type UploadAuth = { token: string; expire: number; signature: string };

/**
 * One set of upload parameters. ImageKit accepts each token only once, so the app asks for one per
 * file. signature = HMAC-SHA1(privateKey, token + expire), as ImageKit's client upload expects.
 */
export function signUpload(privateKey: string, token: string, expire: number): string {
  return createHmac("sha1", privateKey).update(token + String(expire)).digest("hex");
}

export function createUploadAuth(count: number, now = Date.now()): {
  publicKey: string;
  urlEndpoint: string;
  uploads: UploadAuth[];
} {
  const { privateKey, publicKey, urlEndpoint } = config();
  const expire = Math.floor(now / 1000) + AUTH_TTL_SECONDS;
  const uploads = Array.from({ length: count }, () => {
    const token = randomUUID();
    return { token, expire, signature: signUpload(privateKey, token, expire) };
  });
  return { publicKey, urlEndpoint, uploads };
}

/**
 * Deletes everything a user uploaded (profile, portfolio, job and chat photos, certificates):
 * their whole folder. Used when an account is deleted (Phase 12). A missing folder is fine.
 */
export async function deleteUserFolder(userId: string): Promise<void> {
  const { privateKey } = config();
  const res = await fetch(`${API_BASE}/folder`, {
    method: "DELETE",
    headers: {
      Authorization: `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ folderPath: userFolder(userId) }),
    cache: "no-store",
  });
  if (!res.ok && res.status !== 404) throw new Error(`ImageKit folder delete failed with HTTP ${res.status}`);
}

const basicAuth = (privateKey: string) => `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}`;

/**
 * Uploads a file from the server (admin banners). The app never does this: it uploads directly
 * with signed parameters. Returns ImageKit's file id and path.
 */
export async function uploadServerImage(file: File, folder: string): Promise<StoredImage> {
  const { privateKey } = config();
  const body = new FormData();
  body.set("file", file, file.name || "image");
  body.set("fileName", file.name || "banner");
  body.set("folder", folder);
  body.set("useUniqueFileName", "true");
  const res = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
    method: "POST",
    headers: { Authorization: basicAuth(privateKey) },
    body,
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`ImageKit upload failed with HTTP ${res.status}`);
  const saved = (await res.json()) as { fileId?: string; filePath?: string; fileType?: string };
  if (!saved.fileId || !saved.filePath) throw new Error("ImageKit upload returned no file");
  if (saved.fileType !== "image") {
    await deleteImageFile(saved.fileId);
    throw new ApiError(422, "not_an_image");
  }
  return { fileId: saved.fileId, filePath: saved.filePath };
}

/** Deletes one file by id. A file that is already gone is fine. */
export async function deleteImageFile(fileId: string): Promise<void> {
  const { privateKey } = config();
  const res = await fetch(`${API_BASE}/files/${encodeURIComponent(fileId)}`, {
    method: "DELETE",
    headers: { Authorization: basicAuth(privateKey) },
    cache: "no-store",
  });
  if (!res.ok && res.status !== 404) throw new Error(`ImageKit file delete failed with HTTP ${res.status}`);
}

export type StoredImage = { fileId: string; filePath: string };

/**
 * Confirms with ImageKit that the file exists, is an image, and lives in the user's own folder,
 * so nobody can attach another person's file by sending its id. Returns ImageKit's own path.
 */
export async function verifyUserImage(
  image: StoredImage,
  userId: string,
  options: { private?: boolean } = {},
): Promise<StoredImage> {
  const { privateKey } = config();
  const res = await fetch(`${API_BASE}/files/${encodeURIComponent(image.fileId)}/details`, {
    headers: { Authorization: `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}` },
    cache: "no-store",
  });
  if (res.status === 404 || res.status === 400) throw new ApiError(422, "invalid_upload");
  if (!res.ok) {
    console.error(`[api] ImageKit file lookup failed with HTTP ${res.status}`);
    throw new ApiError(502, "uploads_unavailable");
  }

  const file = (await res.json()) as { fileId?: string; filePath?: string; fileType?: string; isPrivateFile?: boolean };
  const folder = `${userFolder(userId)}/`;
  if (file.fileType !== "image" || typeof file.filePath !== "string" || !file.filePath.startsWith(folder)) {
    throw new ApiError(422, "invalid_upload");
  }
  // Certificates must be private files: their URLs only work when signed for an admin.
  if (options.private && file.isPrivateFile !== true) throw new ApiError(422, "not_private");
  return { fileId: image.fileId, filePath: file.filePath };
}
