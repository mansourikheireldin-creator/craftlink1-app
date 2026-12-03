import path from "node:path";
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

export default nextConfig;
