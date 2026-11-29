import { Platform } from 'react-native';

import { apiRequest } from '@/lib/api';

/**
 * Photo uploads: the API signs short-lived parameters (one token per file), the device uploads
 * straight to ImageKit, and only the returned { fileId, filePath } goes back to our API. The
 * ImageKit private key never reaches the app.
 */

const UPLOAD_URL = 'https://upload.imagekit.io/api/v1/files/upload';
const UPLOAD_TIMEOUT_MS = 60_000;

export type ImageRef = { fileId: string; filePath: string };

type UploadAuthResponse = {
  publicKey: string;
  urlEndpoint: string;
  folder: string;
  uploads: { token: string; expire: number; signature: string }[];
};

/** A photo could not be sent to ImageKit (network, timeout or a rejected file). */
export class UploadError extends Error {}

function fileNameFor(uri: string, index: number): string {
  const ext = uri.split('?')[0].match(/\.(jpe?g|png|webp|heic|heif)$/i)?.[1]?.toLowerCase() ?? 'jpg';
  return `photo-${Date.now()}-${index}.${ext === 'jpeg' ? 'jpg' : ext}`;
}

async function appendFile(form: FormData, uri: string, name: string) {
  if (Platform.OS === 'web') {
    // On web the picker returns a blob: or data: URI that has to be read into a Blob first.
    const blob = await (await fetch(uri)).blob();
    form.append('file', blob, name);
  } else {
    // React Native's FormData streams the file from its local URI.
    form.append('file', { uri, name, type: 'image/jpeg' } as unknown as Blob);
  }
}

async function uploadOne(
  uri: string,
  index: number,
  auth: UploadAuthResponse,
  signed: UploadAuthResponse['uploads'][number],
): Promise<ImageRef> {
  const name = fileNameFor(uri, index);
  const form = new FormData();
  await appendFile(form, uri, name);
  form.append('fileName', name);
  form.append('folder', auth.folder);
  form.append('useUniqueFileName', 'true');
  form.append('publicKey', auth.publicKey);
  form.append('token', signed.token);
  form.append('expire', String(signed.expire));
  form.append('signature', signed.signature);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);
  try {
    const res = await fetch(UPLOAD_URL, { method: 'POST', body: form, signal: controller.signal });
    const data = (await res.json().catch(() => null)) as Partial<ImageRef> | null;
    if (!res.ok || !data?.fileId || !data.filePath) throw new UploadError(`upload failed (${res.status})`);
    return { fileId: data.fileId, filePath: data.filePath };
  } catch (err) {
    throw err instanceof UploadError ? err : new UploadError(err instanceof Error ? err.message : 'upload failed');
  } finally {
    clearTimeout(timer);
  }
}

/** Uploads local images in parallel and returns their ImageKit references in the same order. */
export async function uploadImages(token: string | null, uris: string[]): Promise<ImageRef[]> {
  if (uris.length === 0) return [];
  const auth = await apiRequest<UploadAuthResponse>(`/api/uploads/imagekit-auth?count=${uris.length}`, { token });
  return Promise.all(uris.map((uri, i) => uploadOne(uri, i, auth, auth.uploads[i])));
}
