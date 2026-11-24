// Guards apps/mobile from server secrets.
// Expo only inlines EXPO_PUBLIC_* variables into the app bundle, but any other
// variable in apps/mobile/.env* is still loaded into the Expo CLI process and is
// one rename away from shipping to every phone. Server keys belong in
// apps/api/.env.local. Prints variable NAMES only, never values.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(import.meta.dirname, "..", "apps", "mobile");
const files = readdirSync(dir).filter(
  (f) => f.startsWith(".env") && f !== ".env.example",
);

const offenders = [];
for (const file of files) {
  for (const line of readFileSync(join(dir, file), "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/);
    if (match && !match[1].startsWith("EXPO_PUBLIC_")) {
      offenders.push(`${file}: ${match[1]}`);
    }
  }
}

if (offenders.length > 0) {
  console.error(
    "apps/mobile env files may only contain EXPO_PUBLIC_* variables.\n" +
      "Move these to apps/api/.env.local:\n  " +
      offenders.join("\n  "),
  );
  process.exit(1);
}
console.log(`mobile env OK (${files.length} file(s) checked)`);
