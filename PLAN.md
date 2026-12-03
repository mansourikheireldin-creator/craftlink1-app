# Craft: v1 Implementation Plan

A two-sided mobile marketplace for Algeria (launching in **Boumerdès**). Clients find and hire craftsmen, and craftsmen find work. Clients pay craftsmen in cash, outside the app. Craftsman subscriptions and ads come later.

**Stack:** Expo (React Native) mobile app · Next.js on Vercel (API, webhooks, admin panel) · Clerk (Google, Apple, email/phone + password) · Neon Postgres + Drizzle · Inngest · ImageKit · Sentry · EAS builds · npm monorepo
**Languages:** Arabic (default, right-to-left), French, English
**v1 goal:** a closed beta in Boumerdès, through TestFlight and Play internal testing

Legend: `- [ ]` to do · `- [x]` done

**Status (29 Nov 2026):** onboarding is built end to end except photos. The API runs on Vercel (`https://craftlink1-app.vercel.app`) against the Neon `dev` branch, and Clerk sign-ups sync to Neon through the webhook and Inngest. Next: photo uploads (ImageKit), then Phase 4.

---

## Phase 0: Setup and accounts
- [x] Confirm current versions and docs: Expo SDK 58, `@clerk/expo` 4, Sentry React Native 8 (Drizzle, Neon driver, Inngest and ImageKit to confirm when they are added)
- [ ] Check that Clerk can send SMS codes to Algeria (+213): support, cost and deliverability
- [x] Create the monorepo: `apps/mobile` and `apps/api` (npm, each app keeps its own lockfile; root scripts run both)
- [ ] `packages/shared` (types, validation, i18n keys)
- [x] Set up TypeScript and ESLint for the mobile app (Prettier and a shared tsconfig still to do with the monorepo)
- [x] Create the Clerk app and enable Google and Apple sign-in, plus email/phone with password
- [ ] Facebook sign-in and phone sign-in with an SMS code: deferred, the current auth screen is final for now
- [x] Create the Neon project (`DATABASE_URL` set)
- [x] Create Neon `dev` and `production` branches (the app and Vercel use `dev`)
- [ ] Bring the `production` branch up to date with all migrations (it only has the first one)
- [x] Create the Inngest, ImageKit and Sentry projects; all keys are in `.env`
- [x] Create the Vercel project for `apps/api` (`craftlink1-app`, deploys from `main`, Inngest integration, Clerk webhook)
- [ ] Create the EAS project for `apps/mobile` (dev, preview and production profiles)
- [x] Add `.env.example` (no secrets committed)
- [ ] README with local setup steps

## Phase 1: Database and API foundation
- [x] Drizzle schema: `users`, `client_profiles`, `craftsman_profiles`, `crafts`, `craftsman_crafts` (with "Other"), `communes`, `craftsman_service_communes`, `craftsman_working_hours`
- [ ] Drizzle schema: `media` (photos), and `wilayas` when more wilayas are added
- [ ] Drizzle schema: `jobs` (with `offers_closed`), `offers`, `conversations`, `messages`, `job_completions`, `reviews`, `reports`, `blocks`, `banners`, `push_tokens`
- [ ] Constraints and indexes: unique keys (Clerk ID, offer per job and craftsman, review per accepted offer, block pair), and foreign keys with sensible cascades
- [x] Migrations workflow (`drizzle-kit generate` → review → `migrate`; 3 migrations applied on `dev`)
- [x] Seed data: 32 Boumerdès communes and 12 crafts
- [x] API middleware that checks the Clerk login token and loads the current user (`requireClerkUserId` + `ensureUser`)
- [x] Validation and a standard error format (hand-written validators with tests)
- [ ] Move validation to shared zod schemas in `packages/shared`
- [x] Clerk webhook: sync user created, updated and deleted events (via Inngest; updated is an upsert, deleted removes the `users` row)
- [x] Inngest endpoint wired up in Next.js (`/api/inngest`, serving the three user sync functions)
- [ ] Sentry in the API

## Phase 2: Mobile app shell
- [x] Expo Router layout: `(auth)` stack and `(tabs)` with protected routes and an SSO callback route
- [x] Onboarding stack
- [ ] Translations (AR/FR/EN) with Arabic as the default, right-to-left layout, and a language switcher (auth screens are in Arabic only for now)
- [x] Design tokens and base auth components (NativeWind, colors, Tajawal font)
- [x] Clerk auth screens: one auth screen with sign-in, sign-up, forgot password, 2FA code step, and Google + Apple buttons
- [x] API client that sends the Clerk token (in development it follows the dev server's host)
- [ ] Data cache (React Query)
- [x] Sentry in the mobile app (tagged with Clerk user ID only)
- [x] Register for Expo push notifications and save the token (`push_tokens`, migration 0010); EAS project, Firebase (FCM V1) and the Android development build are set up and tested (3 Dec 2026)

## Phase 3: Onboarding
- [x] "Are you a craftsman or looking for a craftsman?" screen
- [x] Client form: first name, last name, birth date (**15+**), optional public phone number
- [x] Craftsman form: first name, last name, birth date (**18+**), birth place, years of experience, certificate or experience only
- [x] Craft picker: primary craft plus specialties, and an **"Other"** option that shows a text field to type the craft
- [x] Craftsman service area: home commune and served communes (Boumerdès)
- [x] Craftsman working days and hours, and an "available now" toggle
- [x] Bio (up to 300 characters)
- [ ] Profile photo and portfolio photos (signed uploads to ImageKit): code, tests and `dev` migration done; needs ImageKit keys in `apps/api/.env.local` and Vercel, then a real upload test
- [x] Server-side age checks (clients 15+, craftsmen 18+), with tests
- [ ] Age and validation error messages in French and English (Arabic only for now)
- [x] Returning users skip onboarding; users who quit halfway resume where they left off
- [ ] Full onboarding test on a phone against the Vercel API (client and craftsman paths)

## Phase 4: Home and directory
- [x] Client tabs: Home, Requests, Favorites, Notifications, Account (the three middle tabs show "coming soon" until their phases)
- [x] Home: hero, search, grid of craft categories, and "craftsmen in Boumerdès" (available now first, then newest)
- [ ] Home banner carousel (by language and active dates): needs the admin panel (Phase 11)
- [x] Category / search screen: craft, commune and "available now" filters; available first, then newest
- [ ] Sort by rating and the "verified" filter: need reviews (Phase 8) and verification (Phase 9)
- [x] Search by name or craft (AR/FR/EN), including "Other" craft names
- [x] Craftsman profile page: photo, bio, crafts, experience, qualification, portfolio, area, hours
- [ ] Profile: verified badge, rating and reviews, public phone if shared
- [ ] "Start chat" / "Request service" buttons work (shown disabled until Phases 6–7)
- [x] Empty, loading and error states
- [ ] Check the new screens on a real phone (verified on web only so far)

## Phase 5: Account and mode switching
- [x] Craftsman tabs (Home, Requests, Chats, More); Requests and Chats show "coming soon" until Phases 6–7
- [x] Craftsman home: greeting, availability, profile-completeness card, preview of the public profile
- [x] Edit the craftsman's photo, bio and portfolio (signed ImageKit uploads)
- [x] Edit craftsman communes and hours; edit client names and public phone (birth date stays fixed: it decides the age rules)
- [x] Edit the craftsman's crafts (primary and specialties)
- [x] One account can be both client and craftsman: "Become a craftsman" from حسابي (adults only; `users.role` is the active mode)
- [x] Switch between client and craftsman mode (a craftsman switching to client gets a client profile from their own details)
- [x] Show or hide the public phone number (stored; craftsmen see it once requests and chats exist)
- [ ] Check the Phase 5 screens on a real phone

## Phase 6: Job posts and offers
- [x] Drizzle schema: `jobs` (with `offers_closed`), `job_photos`, `offers` (migration 0004, applied to `dev`)
- [x] Client creates a job: craft, description, photos, commune, urgency; "طلباتي" lists the client's jobs
- [ ] Optional GPS location on a job (needs `expo-location` and a permission prompt)
- [x] Inngest: notify matching craftsmen (same craft and served commune) with a push notification
- [x] Craftsman: list of open jobs that match them (craft + served commune, never their own), and job details
- [x] Craftsman sends an offer (estimate in DZD and a message); can update or withdraw it while pending
- [x] Client sees offers and accepts one (opening a chat comes with Phase 7)
- [x] After accepting, ask the client: **close the other offers or keep them open**
- [x] If offers are kept open, the client can accept more craftsmen for the same job
- [x] Client can cancel a job (pending offers declined); notifying craftsmen needs push (later)
- [x] Job and offer state machine enforced on the server (`lib/jobs/rules.ts`)

## Phase 7: Chat
- [x] Conversations list (polls about every 30 seconds) with unread counts; client tab "المحادثات" replaces Favorites
- [x] Chat screen (polls about every 4 seconds while open): text, photos and location pins (open Google Maps)
- [x] Chat can start from a profile or from an accepted offer (linked to the job)
- [x] Inngest: push notification for each new message (not between blocked users)
- [x] Read receipts (`read_at`)
- [x] Blocked users cannot message each other

## Phase 8: Job completion and reviews
- [x] Either side marks an accepted job as done, and the other confirms (per accepted offer); the job completes when all accepted offers are done
- [x] Client reviews after confirmation: 1–5 stars and text, one per accepted offer
- [x] Update the craftsman's rating average and count (shown on cards and the profile, with the latest reviews)
- [x] Inngest: send a review reminder 24 h after the job is done (if not reviewed)

## Phase 9: Craftsman verification
- [x] Craftsman uploads certificates as private ImageKit files (المزيد → توثيق الحساب; server checks `isPrivateFile`)
- [x] Verification status: none, pending, verified, rejected (until the admin panel, Claude approves/rejects in the database on request)
- [x] Notify the craftsman when the admin decides
- [x] Verified badge in the directory and on the profile

## Phase 10: Safety
- [x] Report a profile, job or user from a chat (with a reason); reports wait for the admin panel (reporting a single message or review: later)
- [x] Block and unblock users (blocked users are hidden from search and job matching and cannot chat); unblock in الخصوصية والأمان
- [x] Safety notice for clients aged 15–17 (onboarding) and when inviting a craftsman home: shown before accepting an offer and before sharing a location in chat, with an extra parent/guardian tip for 15–17

## Phase 11: Admin panel (Next.js)
- [x] Admin-only access (Clerk `publicMetadata.role = "admin"`, checked on every page and action) at `/admin`, Arabic RTL
- [x] Verification queue: view certificates (10-minute signed private links), approve or reject with a reason
- [x] Reports queue: mark handled or dismiss, cancel a reported request, ban the account (banned accounts list with unban)
- [x] Banners: upload, link, language, start and end dates, order (migration 0012; up to 5 live banners on the client home screen, links open in-app paths or https pages)
- [x] Manage crafts (AR/FR/EN names, icons, order, active), and review "Other" craft names to turn into categories (migration 0011; inactive crafts are hidden from new sign-ups and requests)
- [x] Basic users (search, ban/unban), jobs (status filter, cancel) and reviews lists

## Phase 12: Privacy and account
- [x] Account deletion in the app (required by both stores): الخصوصية والأمان → حذف حسابي; photos removed (and by the Inngest job for dashboard deletions); reviews kept anonymised
- [x] Privacy policy and terms (AR/FR/EN), with Algerian Law 18-07 in mind: public pages `/legal/privacy` and `/legal/terms` (`?lang=ar|fr|en`), linked from sign-up and الخصوصية والأمان. **Draft: needs a lawyer's review**, the `LEGAL_CONTACT_EMAIL` env var in Vercel, and the legal points under Open risks
- [x] Ask for location and notification permissions only when needed, with clear explanations (notifications: an in-app card on the home screens before the OS prompt; location: only when sharing it in chat, after the safety notice)

## Phase 13: Monitoring
- [x] Sentry release tracking and source maps (mobile and API): API reports to the new `craft-api` project (no personal data: `dataCollection` off + `scrubEvent`), releases named after the git commit. Source-map upload needs `SENTRY_AUTH_TOKEN` in Vercel (API) and as an EAS environment variable (app)
- [x] Alerts for new error spikes: Sentry emails for a new or returning error and for 20+ errors in an hour, production only, both projects
- [x] Inngest failure alerts and retries reviewed: every function keeps Inngest's 4 retries; `report-function-failures` sends runs that still fail to Sentry
- [x] Basic counts: sign-ups, jobs posted, offers, completed jobs (admin overview: total, last 7 and 30 days)

## Phase 14: Testing and QA
- [x] API tests: age rules, access control (chats, private certificates), job and offer state machine, review eligibility, blocks. Unit tests (`npm test`) plus integration tests against the Neon `test` branch (`npm run test:integration`, needs `apps/api/.env.test`)
- [x] End-to-end test: post job → offer → accept → chat → done → review through the real API (`src/test/journey.itest.ts`); the on-phone version is in `docs/QA-CHECKLIST.md`
- [ ] Manual right-to-left check in Arabic, plus French and English, on iOS and Android: checklist in `docs/QA-CHECKLIST.md` (to run by hand). The app UI is Arabic-only; FR/EN exist only on the legal pages
- [x] Slow network and offline error handling: 15 s timeout, one automatic retry for reads, retry buttons, offline errors no longer sent to Sentry

## Phase 15: Closed beta (Boumerdès)
- [ ] Production Neon branch, Vercel prod, EAS production builds
- [ ] TestFlight and Play internal testing release
- [ ] Sign up and onboard first craftsmen before inviting clients
- [ ] Invite 20–50 beta users and collect feedback

---

## Later (not in v1)
- [ ] Craftsman subscriptions and paid profile ads (choose between Apple and Google in-app purchase and a local Algerian provider)
- [ ] More wilayas
- [ ] Map with radius search
- [ ] Real-time chat provider if usage grows
- [ ] Public website for clients

## Assumptions
1. Craftsmen pick a home commune and served communes inside Boumerdès. Job alerts go to craftsmen with the same craft and a matching served commune.
2. GPS is optional. The client shares it on a job or in chat as a pin that opens Google or Apple Maps. There is no map inside the app in v1.
3. Admins manage the craft list, starting with around 12 crafts in AR/FR/EN.
4. A chat can start from a profile or from an accepted offer.
5. The public phone number is separate from the sign-in phone number, and showing it is optional.
6. Push notifications are the only alert channel.
7. Account deletion is in the app, and reviews are kept anonymised.
8. Chat polls about every 4 seconds while open, and the chat list about every 30 seconds.
9. If other offers stay open, the client can accept more craftsmen for the same job. Each one is completed and reviewed separately.
10. A craftsman who picks "Other" appears in search by the typed name, not in the category grid, until an admin creates the category.
11. The beta has about 20–50 users, so there are no special performance targets.

## Open risks
1. Clerk SMS sign-in to Algeria (+213): support and cost
2. Subscriptions on iOS and Android probably have to use Apple and Google in-app purchase, and Stripe doesn't work for Algerian merchants
3. Facebook login needs Meta app review. Apple sign-in is required on iOS when other social logins are offered
4. Clients aged 15–17 inviting adult strangers home, and personal data protection under Algerian Law 18-07. To check with a lawyer before launch: declaring the processing to the ANPDP (national data protection authority), storing data with providers outside Algeria, and how to collect a guardian's consent for 15–17 year olds (today the app only states it in the terms)
5. Empty directory at launch: craftsmen must be signed up first
6. Arabic right-to-left quality and the wording of craft names
7. Polling cost and delay if chat use grows
8. Exact library versions must be confirmed when setting up
