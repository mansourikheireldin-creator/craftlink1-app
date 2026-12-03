import type { ErrorEvent } from "@sentry/nextjs";

/**
 * Sentry for the API (Phase 13). The DSN is a public identifier (like the mobile one), so it can
 * live in code; SENTRY_DSN overrides it. Events are only sent from deployed builds.
 */
export const SENTRY_DSN =
  process.env.SENTRY_DSN ?? "https://c6f1eb7764035a29133b0a6857a864ff@o4512442218250240.ingest.de.sentry.io/4512537955401808";

const SENSITIVE_HEADERS = ["authorization", "cookie", "set-cookie", "svix-signature", "x-inngest-signature"];

/**
 * Drops personal data before an event leaves the server: request bodies, cookies, auth and
 * signature headers, query strings, and any user field other than the id.
 */
export function scrubEvent<T extends Pick<ErrorEvent, "request" | "user">>(event: T): T {
  if (event.request) {
    delete event.request.data;
    delete event.request.cookies;
    delete event.request.query_string;
    if (event.request.url) event.request.url = event.request.url.split("?")[0];
    const headers = event.request.headers;
    if (headers) {
      for (const key of Object.keys(headers)) {
        if (SENSITIVE_HEADERS.includes(key.toLowerCase())) delete headers[key];
      }
    }
  }
  if (event.user) event.user = event.user.id ? { id: event.user.id } : {};
  return event;
}
