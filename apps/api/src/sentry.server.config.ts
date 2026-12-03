import * as Sentry from "@sentry/nextjs";
import { scrubEvent, SENTRY_DSN } from "@/lib/monitoring";

// Server runtime (route handlers, admin pages, server actions, Inngest functions).
Sentry.init({
  dsn: SENTRY_DSN,
  enabled: process.env.NODE_ENV === "production",
  environment: process.env.VERCEL_ENV ?? "development",
  // Collect no personal data: no user info, cookies, headers, bodies or query strings.
  dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
  // A small sample of request traces keeps the free plan's quota for errors.
  tracesSampleRate: 0.1,
  beforeSend: scrubEvent,
  beforeSendTransaction: scrubEvent,
});
