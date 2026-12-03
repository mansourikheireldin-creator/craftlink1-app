import path from "node:path";
import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The monorepo has no npm workspaces: each app keeps its own lockfile. Without this, Turbopack
  // sees the root package-lock.json, picks the repo root, and watches apps/mobile as well.
  turbopack: {
    root: path.resolve(__dirname),
  },
  experimental: {
    // Admin banner uploads go through a server action (images up to 3.5 MB, checked in
    // lib/banners.ts). Vercel caps request bodies at 4.5 MB.
    serverActions: { bodySizeLimit: "4mb" },
  },
};

// Phase 13: Sentry releases (named after the Vercel git commit) and source maps. Maps are only
// uploaded when SENTRY_AUTH_TOKEN is set in Vercel; without it the build simply skips the upload.
export default withSentryConfig(nextConfig, {
  org: "mansouri-ilyes",
  project: "craft-api",
  silent: !process.env.CI,
  telemetry: false,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
});
