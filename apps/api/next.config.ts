import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The monorepo has no npm workspaces: each app keeps its own lockfile. Without this, Turbopack
  // sees the root package-lock.json, picks the repo root, and watches apps/mobile as well.
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
