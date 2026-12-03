# Craft — manual QA checklist (Phase 14)

Run this on a real phone before each beta build. Automated tests cover the server rules
(`apps/api`: `npm test` and `npm run test:integration`; `apps/mobile`: `npx jest`); this list covers what
only a person can see.

Use two accounts: **A** (client) and **B** (craftsman, same craft and commune as A's request).

## 1. Full journey
- [ ] Sign up a new account with email; the terms/privacy links under «إنشاء حساب» open.
- [ ] Client onboarding: name, birth date, optional phone → lands on the home screen.
- [ ] Craftsman onboarding on B: crafts, communes, hours, photo → dashboard.
- [ ] A posts a request (with a photo) → B gets a notification and sees it in «الطلبات».
- [ ] B sends an offer → A gets a notification and sees it on the request.
- [ ] A accepts → the safety notice appears first → B is notified.
- [ ] A opens the chat, sends text, a photo, and «موقعي» (safety notice first) → B receives all three.
- [ ] B marks the work done → A confirms → A can rate; B sees the rating on their profile.

## 2. Arabic, right-to-left
- [ ] Text is right-aligned everywhere; back arrows point the right way; lists scroll from the right.
- [ ] Mixed text (Arabic with numbers, prices in DZD, phone numbers, French place names) reads in order.
- [ ] Long names and long craft names don't overflow buttons or cards.
- [ ] Dark mode: every screen is readable.

## 3. Weak or no connection
- [ ] Airplane mode on the home screen: an error with «إعادة المحاولة» appears, no crash; retry works once back online.
- [ ] Airplane mode while saving (an offer, a message): a clear "check your connection" message; nothing is sent twice.
- [ ] Chat open, connection drops for ~30 s, comes back: new messages appear by themselves.
- [ ] Slow network (Android developer options → network throttling, or a weak signal): screens show loading, then content or an error within ~15 s.

## 4. Safety and account
- [ ] Report and block from a chat; the blocked person disappears from search and requests; unblock in «الخصوصية والأمان».
- [ ] A 15–17 year old test account sees the safety screen in onboarding and the red parent tip before accepting.
- [ ] Delete an account → it can't sign in again; its reviews remain without a name.

## 5. Languages
The app itself is **Arabic only** for now. French and English exist only on the legal pages
(`/legal/privacy?lang=fr|en`). Check those pages switch language and read left-to-right.
