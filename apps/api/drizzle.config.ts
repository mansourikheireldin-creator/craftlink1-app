import { defineConfig } from "drizzle-kit";

// drizzle-kit does not load .env.local by itself: run it with the variable set,
// e.g. `node --env-file=.env.local node_modules/drizzle-kit/bin.cjs push`.
export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
