import * as Sentry from '@sentry/react-native';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

import { apiRequest, ApiRequestError, NetworkError } from '@/lib/api';

/**
 * Photo uploads: the API signs short-lived parameters (one token per file), the device uploads
 * straight to ImageKit, and only the returned { fileId, filePath } goes back to our API. The
 * ImageKit private key never reaches the app.
 *
 * Phone photos are several megabytes; over mobile data a batch of them timed out before
 * reaching ImageKit. So on iOS/Android each photo is first downscaled (longest side
 * MAX_SIDE px) and re-encoded as JPEG, and at most UPLOAD_CONCURRENCY upload at once.
 */

const UPLOAD_URL = 'https://upload.imagekit.io/api/v1/files/upload';
const UPLOAD_TIMEOUT_MS = 90_000;
const UPLOAD_CONCURRENCY = 2;
/** Longest side after downscaling: sharp on any phone screen, a few hundred KB as JPEG. */
const MAX_SIDE = 1600;
const JPEG_QUALITY = 0.7;

export type ImageRef = { fileId: string; filePath: string };

type UploadAuthResponse = {
  publicKey: string;
  urlEndpoint: string;
  folder: string;
  uploads: { token: string; expire: number; signature: string }[];
};

/** A photo could not be sent to ImageKit (network, timeout or a rejected file). */
export class UploadError extends Error {
  constructor(
    message: string,
    /** ImageKit's HTTP status, or null when the request never got an answer. */
    readonly status: number | null = null,
  ) {
    super(message);
  }
}

/**
 * Downscales and re-encodes a picked photo on iOS/Android. Small photos keep their size;
 * web uploads go as picked (the browser already holds the file).
 */
async function prepareImage(uri: string): Promise<{ uri: string; type: string; ext: string }> {
  if (Platform.OS === 'web') return { uri, type: 'image/jpeg', ext: 'jpg' };
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const longest = Math.max(original.width, original.height);
  const image =
    longest > MAX_SIDE
      ? await ImageManipulator.manipulate(uri)
          .resize(original.width >= original.height ? { width: MAX_SIDE } : { height: MAX_SIDE })
          .renderAsync()
      : original;
  const saved = await image.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });
  return { uri: saved.uri, type: 'image/jpeg', ext: 'jpg' };
}

async function appendFile(form: FormData, file: { uri: string; type: string }, name: string) {
  if (Platform.OS === 'web') {
    // On web the picker returns a blob: or data: URI that has to be read into a Blob first.
    const blob = await (await fetch(file.uri)).blob();
    form.append('file', blob, name);
  } else {
    // Expo SDK 58 replaces the global fetch with expo/fetch, which does NOT support React
    // Native's `{ uri, name, type }` FormData parts (expo/src/winter/fetch/convertFormData.ts);
    // the request failed before leaving the phone ("imagekit-network"). It accepts objects with
    // `bytes()`, which expo-file-system's File provides.
    form.append('file', new File(file.uri) as unknown as Blob, name);
  }
}

async function uploadOne(
  uri: string,
  index: number,
  auth: UploadAuthResponse,
  signed: UploadAuthResponse['uploads'][number],
  isPrivate: boolean,
): Promise<ImageRef> {
  const file = await prepareImage(uri);
  const name = `photo-${Date.now()}-${index}.${file.ext}`;
  const form = new FormData();
  await appendFile(form, file, name);
  form.append('fileName', name);
  form.append('folder', auth.folder);
  form.append('useUniqueFileName', 'true');
  // Private files (certificates) only open through URLs signed by the server, for admins.
  if (isPrivate) form.append('isPrivateFile', 'true');
  form.append('publicKey', auth.publicKey);
  form.append('token', signed.token);
  form.append('expire', String(signed.expire));
  form.append('signature', signed.signature);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);
  try {
    const res = await fetch(UPLOAD_URL, { method: 'POST', body: form, signal: controller.signal });
    const data = (await res.json().catch(() => null)) as (Partial<ImageRef> & { message?: string }) | null;
    if (!res.ok || !data?.fileId || !data.filePath) {
      throw new UploadError(`ImageKit upload failed (${res.status}): ${data?.message ?? 'no details'}`, res.status);
    }
    return { fileId: data.fileId, filePath: data.filePath };
  } catch (err) {
    if (err instanceof UploadError) throw err;
    const reason = controller.signal.aborted ? 'timed out' : err instanceof Error ? err.message : 'network error';
    throw new UploadError(`ImageKit upload ${reason}`);
  } finally {
    clearTimeout(timer);
  }
}

/** Runs `work` over the items with at most `limit` in flight, keeping results in order. */
async function mapLimit<T, R>(items: T[], limit: number, work: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await work(items[i], i);
    }
  });
  await Promise.all(runners);
  return results;
}

/**
 * A short, non-personal code for why saving photos failed, e.g. "api-503-uploads_unavailable",
 * "imagekit-400", "imagekit-timeout", "network". Used for Sentry and shown in development builds.
 */
export function uploadFailureCode(err: unknown): string {
  if (err instanceof UploadError) {
    if (err.status !== null) return `imagekit-${err.status}`;
    return err.message.includes('timed out') ? 'imagekit-timeout' : 'imagekit-network';
  }
  if (err instanceof ApiRequestError) return `api-${err.status}-${err.code}`;
  if (err instanceof NetworkError) return 'network';
  return err instanceof Error ? `error-${err.name}` : 'error-unknown';
}

/** Reports a failed photo save (any step) to Sentry and returns its code. */
export function reportUploadFailure(err: unknown, screen: string): string {
  const code = uploadFailureCode(err);
  Sentry.captureException(err, { tags: { area: 'uploads', screen, code } });
  if (__DEV__) {
    // Shows up in the `npx expo start` terminal. Code and message only — no photo, token or user data.
    console.warn(`[uploads] ${screen} failed: ${code} — ${err instanceof Error ? err.message : String(err)}`);
  }
  return code;
}

/** Appends the failure code to a message in development builds only. */
export function withDevCode(message: string, code: string): string {
  return __DEV__ ? `${message} (${code})` : message;
}

/**
 * Uploads local images (at most two at a time) and returns their ImageKit references in order.
 * `private` uploads them as private files (verification certificates).
 */
export async function uploadImages(
  token: string | null,
  uris: string[],
  options: { private?: boolean } = {},
): Promise<ImageRef[]> {
  if (uris.length === 0) return [];
  const auth = await apiRequest<UploadAuthResponse>(`/api/uploads/imagekit-auth?count=${uris.length}`, { token });
  try {
    return await mapLimit(uris, UPLOAD_CONCURRENCY, (uri, i) => uploadOne(uri, i, auth, auth.uploads[i], options.private ?? false));
  } catch (err) {
    // Status and reason only — never the file, token or signature.
    Sentry.captureException(err, {
      tags: { area: 'uploads', status: err instanceof UploadError ? String(err.status ?? 'none') : 'unknown' },
      extra: { count: uris.length },
    });
    throw err;
  }
}
