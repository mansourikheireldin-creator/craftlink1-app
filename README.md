# Craft

A two-sided marketplace for Algeria: clients find craftsmen, and craftsmen find work. See [PLAN.md](PLAN.md) for the roadmap.

## Structure

```
apps/
  mobile/   Expo SDK 58 app (React Native 0.88, Expo Router, Clerk, NativeWind)
  api/      Next.js 16 API (Clerk token auth, Drizzle + Neon Postgres, Inngest)
scripts/    repo tooling (env guard)
```

Each app keeps its own `package.json`, lockfile and `node_modules`. The root only orchestrates. There are no npm workspaces yet, because the two apps pin different React patch versions.

## Setup

```bash
npm run setup          # installs root, apps/api and apps/mobile dependencies
```

Environment files are never committed:

| App | File | Contents |
|---|---|---|
| `apps/api` | `.env.local` (copy `.env.example`) | Server secrets: `DATABASE_URL`, `CLERK_SECRET_KEY`, ... |
| `apps/mobile` | `.env` (copy `.env.example`) | Public `EXPO_PUBLIC_*` values only |

`npm run check:env` fails if `apps/mobile` env files contain anything other than `EXPO_PUBLIC_*`. It runs automatically before `dev:mobile`.

## Commands (from the repo root)

| Command | What it does |
|---|---|
| `npm run dev` | API (port 3000) and Expo dev server together |
| `npm run dev:api` | API only |
| `npm run dev:mobile` | Expo dev server only |
| `npm run build` | Production build of the API. Mobile builds go through EAS. |
| `npm run typecheck` | `tsc --noEmit` in both apps |
| `npm test` | API tests (`node --test` via tsx), then mobile tests (Jest + Testing Library) |
| `npm run lint` | `expo lint` for the mobile app |
| `npm run verify` | env guard, typecheck, lint and tests |

Database commands run inside `apps/api` (`npm run db:generate`, `db:migrate`). Develop on a Neon dev branch, never on production.
