# CraftLink — Agent Guide

CraftLink is an Expo / React Native app (iOS, Android, web) with a server layer built on Expo Router API routes. Prioritize mobile-first patterns, native UI, performance, and cross-platform compatibility.

## Stack

| Layer | Choice |
|---|---|
| App | Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6 |
| Routing | Expo Router (`typedRoutes` on), **native tabs only** |
| Server | Expo Router API routes (`+api.ts`), `web.output: "server"` |
| Database | Postgres on **Neon** |
| ORM | **Drizzle** (`drizzle-orm` + `drizzle-kit`) |
| Auth | **Clerk** |
| Images | **ImageKit** (upload, storage, URL-based optimization) |
| Background jobs | **Inngest** |
| Errors & monitoring | **Sentry** (`@sentry/react-native`) |
| Animation | Reanimated 4 + Worklets, Gesture Handler 3 |
| Styling | NativeWind 4 (Tailwind 3) |
| Package manager | **npm** (`package-lock.json`) |

React Compiler is enabled (`experiments.reactCompiler`). Do not add `useMemo`, `useCallback`, or `React.memo` by hand unless profiling shows a need.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. Before writing code that touches an Expo, EAS, or React Native API:

1. Read the `expo` major version in `package.json` (currently 58).
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v58.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt and follow its links. Never answer from memory.

The same applies to Clerk, Drizzle, Neon, ImageKit, Inngest and Sentry: check the current docs (or the matching skill / MCP server, when available) before using an API.

## Commands

```bash
npx expo install <package>  # ALWAYS use instead of npm install — resolves SDK-compatible versions
npx expo start              # dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency/config issues
npx expo install --fix      # fix incompatible package versions
npx drizzle-kit generate    # create a SQL migration from schema changes
npx drizzle-kit migrate     # apply migrations
npx inngest-cli@latest dev  # local Inngest dev server
```

Server-only packages (`drizzle-orm`, `@neondatabase/serverless`, `inngest`, `@imagekit/nodejs`, Clerk backend SDK) may be installed with `npm install`; `drizzle-kit` goes in devDependencies.

Run lint and typecheck before declaring any task done. For UI changes, also check the screen on a device or simulator.

## Navigation — native tabs, always

- All navigation uses **Expo Router**. Routes live in `src/app/`. Every file there is a screen or API route, and `_layout.tsx` files define navigators.
- Tabs **must** use `NativeTabs` from `expo-router/native-tabs` (see `src/components/app-tabs.tsx`). Never use JavaScript tab bars: no `Tabs` from `expo-router`, no `@react-navigation/bottom-tabs`, no custom tab bar components.
- Use native stacks with native headers. For sheets and modals, use `presentation: 'formSheet' | 'modal'` instead of custom JS modals.
- Tab icons: on iOS, prefer SF Symbols (`sf` prop / `expo-symbols`); on Android, use template PNG or vector icons.
- Keep `app-tabs.web.tsx` in sync when tabs change.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`. Docs: https://docs.expo.dev/router/introduction.md

## Native-first UI

- Prefer native components: `@expo/ui` for controls, `expo-symbols` for icons, `expo-glass-effect` for glass surfaces, and `expo-image` (never RN `<Image>`).
- Support light and dark mode (`userInterfaceStyle: "automatic"`).
- Respect safe areas (`react-native-safe-area-context`).
- Animations run on the UI thread with Reanimated. Never animate with `setState`.
- Design references live in `design/`: `design-system.png`, `auth-ui-design.png`, `app-ui-design-inspiration.png`. Match them; don't invent colors, fonts, or spacing.
- Styling: use NativeWind classes. `src/constants/theme.ts` and the `Themed*` components are create-expo-app leftovers. Move tokens into `tailwind.config.js` rather than extending them.

## Project structure

```
src/
  app/                 # routes only
    (tabs)/            # tab screens, rendered by NativeTabs
    api/               # server API routes: *+api.ts
  components/          # shared components; ui/ for primitives
  hooks/
  constants/
  lib/                 # client-side helpers (api client, imagekit url builder)
  server/              # server-only code — NEVER import from client code
    db/
      index.ts         # Drizzle client (Neon driver)
      schema/          # Drizzle table definitions
    inngest/
      client.ts
      functions/
drizzle/               # generated migrations (commit them)
drizzle.config.ts
```

- Keep non-route code out of `src/app/`.
- Use kebab-case file names (`app-tabs.tsx`) and `@/` imports. Export named components, except for route files, which need default exports.

## Backend architecture

The app **never** talks to Postgres, ImageKit's private API, or Inngest directly. All of that goes through API routes in `src/app/api/`, which run on the server.

```
App (Clerk session token) ──► src/app/api/*+api.ts ──► verify Clerk token
                                                     ├─► Drizzle ─► Neon Postgres
                                                     ├─► ImageKit (signed uploads)
                                                     └─► inngest.send(event)
```

### Database — Neon + Drizzle

- Use the Neon serverless driver with Drizzle (`drizzle-orm/neon-http`, or `neon-serverless` when you need transactions).
- `DATABASE_URL` is read only on the server.
- Define the schema with Drizzle in `src/server/db/schema/`. Use `snake_case` table and column names, include `id`, `created_at`, and `updated_at`, and store the Clerk user id (`text`) as the owner key.
- Every schema change goes through `drizzle-kit generate` → review the SQL → `drizzle-kit migrate`. Never use `drizzle-kit push` against a shared or production branch.
- Use Drizzle's query builder or the `sql` template. Never concatenate strings into SQL.
- Develop on a Neon dev branch, never on the production branch.

### Auth — Clerk

- Use Clerk's Expo SDK in the app and its backend SDK in API routes. Check the Clerk skills / docs for the current package names for SDK 58.
- Wrap the root layout in the Clerk provider, and store tokens with `expo-secure-store`.
- Protect routes with Expo Router layouts: redirect signed-out users to the auth group.
- Every API route that touches user data verifies the Clerk session token and scopes queries to that `userId`. Never trust a user id sent in the request body.
- Keep users in sync with Clerk webhooks (`src/app/api/webhooks/clerk+api.ts`), verifying the signature, and upsert them into the `users` table.

### Images — ImageKit

- Uploads go **directly from the device to ImageKit** using short-lived auth parameters signed by an API route (`/api/imagekit/auth`). The private key never leaves the server.
- Store the ImageKit `fileId` and path in Postgres, not full transformed URLs.
- Render through `expo-image` with ImageKit URL transformations (width matched to the layout × pixel ratio, `f-auto`, `q-auto`). Build URLs with a single helper in `src/lib/`.

### Background jobs — Inngest

- One client in `src/server/inngest/client.ts`. Put functions in `src/server/inngest/functions/` and serve them from `src/app/api/inngest+api.ts`.
- Use jobs for slow or retryable work: image post-processing, emails/notifications, webhook fan-out, cleanup.
- Name events `domain/entity.action` (e.g. `craft/listing.created`) and type them.
- Wrap side effects in `step.run`. Functions must be idempotent.

### Errors & monitoring — Sentry

- Sentry is initialized in `src/app/_layout.tsx` with the Expo Router integration. Don't re-initialize it elsewhere.
- Use `Sentry.captureException` for handled errors that matter. Don't swallow errors silently.
- In API routes and Inngest functions, report failures with context (route, userId), but never include PII, tokens, or request bodies.
- Set the Clerk user on the Sentry scope after sign-in (id only).

## Environment variables

- Only `EXPO_PUBLIC_*` variables reach the app bundle, and they are **public**. Never put secrets there.
- Client: `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`, `EXPO_PUBLIC_IMAGEKIT_URL_ENDPOINT`, `EXPO_PUBLIC_IMAGEKIT_PUBLIC_KEY`.
- Server only: `DATABASE_URL`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SIGNING_SECRET`, `IMAGEKIT_PRIVATE_KEY`, `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`, `SENTRY_AUTH_TOKEN`.
- `.env` is never committed, and its values are never printed. Keep `.env.example` up to date with the variable names.

## Building with EAS

Build, sign, and submit in the cloud with `npx eas-cli@latest build | submit | update`. Docs: https://docs.expo.dev/eas/index.md

## Rules

- `ios/` and `android/` are generated (Continuous Native Generation). Never edit them by hand. Configure native behavior in `app.json` and config plugins.
- Expo Go only includes bundled native modules. After adding native code, use a development build (`npx expo run:ios|android` or `eas build --profile development`). `expo-dev-client` is already installed.
- Prefer Expo modules over third-party libraries, and check available skills before adding dependencies.
- **Ask first** before: `eas build` / `eas submit` / `eas update`, running migrations against production, creating Neon projects or branches, changing Clerk production settings, or anything else that costs money or publishes.
- Template leftovers (`explore.tsx`, `hint-row`, `web-badge`, `animated-icon`, PNG tab icons) are placeholders. Replace them; don't build on them.
