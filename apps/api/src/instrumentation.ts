import * as Sentry from "@sentry/nextjs";

/** Loads Sentry for the runtime Next.js starts (Phase 13). */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") await import("./sentry.server.config");
  if (process.env.NEXT_RUNTIME === "edge") await import("./sentry.edge.config");
}

// Errors thrown in Server Components, admin pages, server actions and the proxy.
export const onRequestError = Sentry.captureRequestError;
