import * as Sentry from "@sentry/nextjs";
import { scrubEvent, SENTRY_DSN } from "@/lib/monitoring";

// Edge runtime (only if a route or the proxy ever runs on the edge).
Sentry.init({
  dsn: SENTRY_DSN,
  enabled: process.env.NODE_ENV === "production",
  environment: process.env.VERCEL_ENV ?? "development",
  dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
  tracesSampleRate: 0.1,
  beforeSend: scrubEvent,
  beforeSendTransaction: scrubEvent,
});
