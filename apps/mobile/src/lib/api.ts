/**
 * Client for the Craft API (apps/api). Every call carries the Clerk session token; the server
 * derives the user from it. Never put secrets here: EXPO_PUBLIC_* values ship in the bundle.
 */
import { currentDevHost, resolveApiUrl } from './api-url';

const API_URL = resolveApiUrl(process.env.EXPO_PUBLIC_API_URL, currentDevHost());
const TIMEOUT_MS = 15_000;
const RETRY_DELAY_MS = 800;

/** A full URL on the API host, for pages opened in the browser (e.g. the privacy policy). */
export function apiUrl(path: string): string | null {
  return API_URL ? `${API_URL}${path}` : null;
}

export type ApiFieldError = { field: string; code: string };

/** The server answered with an error body `{ error: { code, fields? } }`. */
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly fields: ApiFieldError[] = [],
  ) {
    super(code);
  }
}

/** The request never got an answer: offline, DNS, timeout, or the API is down. */
export class NetworkError extends Error {}

export async function apiRequest<T>(
  path: string,
  {
    token,
    method = 'GET',
    body,
  }: { token: string | null; method?: 'GET' | 'PUT' | 'POST' | 'DELETE'; body?: unknown },
): Promise<T> {
  if (!API_URL) throw new Error('Missing EXPO_PUBLIC_API_URL — add it to .env (see .env.example).');
  if (!token) throw new ApiRequestError(401, 'unauthenticated');

  const send = async (): Promise<Response> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      return await fetch(`${API_URL}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
    } catch (error) {
      throw new NetworkError(error instanceof Error ? error.message : 'network error');
    } finally {
      clearTimeout(timer);
    }
  };

  let response: Response;
  try {
    response = await send();
  } catch (error) {
    // Phase 14: weak mobile connections drop requests now and then. Reads are safe to repeat, so a
    // GET gets one more try after a short pause; writes are never repeated automatically.
    if (!(error instanceof NetworkError) || method !== 'GET') throw error;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    response = await send();
  }

  const data = (await response.json().catch(() => null)) as
    | (T & { error?: { code?: string; fields?: ApiFieldError[] } })
    | null;
  if (!response.ok) {
    throw new ApiRequestError(
      response.status,
      data?.error?.code ?? 'server_error',
      data?.error?.fields ?? [],
    );
  }
  return data as T;
}
