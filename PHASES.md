# Gas Paalo: phases and changes

| Phase | Scope | Status |
|---|---|---|
| 1 | Tracking, OTP, recovery | In code, not re-tested in full |
| 2 | Dealer auth and dashboard | In code, not re-tested in full |
| 3 | Admin and dealer approval | In code, not re-tested in full |
| 4 | SMS inbox and notifications | Done (2026-12-29) |
| 5 | Public board and UI/UX | Done (2026-12-30) |
| 6 | Security, database, end-to-end testing | Next (planned below) |

## Phase 4 changes
| Message | Sent when |
|---|---|
| Registration | Household joins (existing) |
| Gas ready and pickup code | Cylinder offered (existing, one SMS covers both) |
| Turn is close | Offers move the queue; next 3 waiting, once each (new) |
| Reminder | 3 hours or less left and at least half the offer time passed (new) |
| Expired | Offer passes its deadline (new) |
| Collected | Dealer verifies the code (new) |

- Outdated unsent messages are no longer sent; the inbox marks them "Not needed".
- Inbox shows message type and household name, with a type filter.
- The cron also picks up offers that are due a reminder.

**New:** `worker/notify.ts`, `PHASES.md`
**Modified:** `worker/{index,queue,sms,dealer}.ts`, `shared/types.ts`, `src/features/DealerPanels.tsx`
**Migrations:** none. **New environment variables:** none.

## Phase 5 changes
- **Public board:** new `GET /api/board`, no login. Fields are copied one by one (id, name, area, received, collected, offered, available, waiting), so private data cannot leak. Page shows totals, dealer or area search, an "available / no cylinders" badge, last-updated time and refresh, and loading, empty and error states. Pending, rejected and suspended dealers are not listed.
- **UI/UX:** shared parts in `src/components/ui.tsx` (status badges with icon and text, number tiles, loading, empty and error notes, in-page confirm instead of pop-ups). Tables turn into cards on phones. Forms get a numeric keypad, autofill hints and a "please wait" state. The request page explains each state (waiting, ready with code and time left, collected, expired, cancelled) and offers "join again". Dealer dashboard is grouped into cards with headings. Admin shows translated status badges. Skip link, footer, page scrolls to top on navigation. Password-changed alert replaced by an on-page notice.
- Form screens (join, track, dealer login and register, admin login, request page) are centred on the page, horizontally and vertically.
- Public data is refreshed every 10 s only while the tab is visible.

**New:** `src/components/ui.tsx`, `src/lib/fields.ts`
**Modified:** `worker/{index,queue}.ts`, `shared/types.ts`, `src/App.tsx`, `src/index.css`, `src/components/ApiForm.tsx`, `src/lib/{api,i18n}.ts`, `src/features/*`
**Migrations:** none. **New environment variables:** none.

## Join limits and toasts
- A number can hold one active request (existing), cannot join any queue for `COOLDOWN_DAYS` (default 30) after collecting, and can join at most 3 times in 24 hours. The same rules apply to walk-ins.
- Success and action messages show as toasts. Explanatory text and the footer were removed.
- **Migration:** `0006_household_index.sql` (index only). **New variable:** `COOLDOWN_DAYS`.
- **Limit of the check:** it is per phone number, so a person with several SIM cards gets one allowance per number. Walk-ins need no OTP.

## Sounds
- Every toast plays a short tone (success, error, info), and the household page plays another when a waiting request becomes ready while it is open. The header has an on/off button, remembered per browser.
- Browsers stay silent until the person has tapped or typed on the page.

## Run and deploy
    npm install
    cp .dev.vars.example .dev.vars
    npm run db:local
    npm run dev
    npm run deploy        # full steps are in README.md

## Test by hand
With demo mode on, join 5 households and add 1 cylinder: the inbox shows an offer and 3 "turn is close" messages.
Verify the code for a "Collected" message. Reminder and expiry follow the offer deadline (`OFFER_HOURS`).

## Tested
Build, lint, and a local API run: the six message types, wrong and used codes, no duplicate messages,
failed send recorded, outdated message flagged.

**Not tested:** real Sparrow or TextBee delivery, the screens in a browser or on a phone, the Retry button.

## Phase 5 tested
Build and lint. Local API run (21 checks): board needs no login; its fields are limited to the list above; it contains no name, phone, token or code; pending and suspended dealers are hidden; counts stay right after offer, pickup, cancel and restock; another dealer cannot verify a code; used code rejected; admin and dealer routes reject missing or wrong credentials. Screenshots in Chrome at 1280 and 360 px (English and Nepali): board, join, request (ready and waiting), dealer login and dashboard, admin login. No sideways scrolling.
**Not tested:** admin dashboard screen after login, the browser on a real phone, screen readers, keyboard-only use of every screen.

## Differences and open items
- `src/index.css` still holds unused rules from the original design. They were left in place.
- Board counts can lag up to a minute after an offer expires, until the cron or a dealer action refreshes the queue.
- The PDF's Node/Express/MySQL stack is replaced by Workers and D1, as requested.
- The PDF's demo "Expire now" button was not found in the code. Its demo script needs it.
- Tracking tokens do not expire, though the improvement request asks for this (Phase 6).
- Before turning on real SMS, clear or mark old unsent messages, or they may be sent.
- A household can now get up to 4 or 5 messages, which affects SMS cost.
- Cancellations alone do not trigger "turn is close".

## Phase 6 plan: security audit, database check, end-to-end testing
Goal: find and fix weak spots, then prove the whole customer-to-dealer flow works. Existing features and data stay as they are.

### 1. Security fixes (known gaps first)
| Item | Today | Planned |
|---|---|---|
| Tracking tokens | Never expire | Add an expiry (for example 30 days after the request ends) and refuse expired tokens. Needs one migration |
| Admin access | One shared `ADMIN_TOKEN`, compared directly | Compare in constant time, keep rate limit, record admin actions in the audit log |
| Audit log | Records stock, pickup and dealer status only | Also record cancellations, complaint changes, password changes, failed logins and admin actions |
| CSRF | JSON-only requests and `SameSite=Strict` cookie | Check the `Origin` header on all POST requests |
| Security headers | None set | Add `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` |
| Public routes | `/api/board` and `/api/dealers` are open | Confirm no private field, add a short cache or rate limit if traffic grows |
| Dealer password hashing | PBKDF2, 100,000 rounds | Keep. Raise rounds if the Workers CPU limit allows |
| Error and log output | Errors are logged with `console.error` | Confirm no OTP, code, token or phone number is ever logged in production |
| Demo mode | `DEMO_OTP=true` shows codes and links on screen | Refuse to start if demo mode is on together with a real SMS provider, unless forced |

### 2. Database checks
- Run all migrations against a copy of the current database and confirm existing rows survive.
- Check foreign keys, unique indexes (`one_active`, `live_code`) and add missing indexes (for example on `messages(request_id)` and `audit(dealer_id)`).
- Add a clean-up for old rows: expired OTPs, old login attempts, old sessions.
- Write down how to roll back each migration.

### 3. Missing demo and test tools
- A dealer "Expire now" button, or a test-only way to move an offer deadline, so expiry can be shown and tested. Never available when demo mode is off.
- A seed script for demo data (dealers, households, stock).

### 4. End-to-end test script (`npm run test:e2e`)
Runs against the local server and covers every item in the checklist:
customer registration, duplicate phone, OTP (wrong, expired, rate limit), tracking, cancellation, dealer signup, approval, rejection and suspension, stock entry and duplicate submit, FIFO offers to several households, correct, wrong and used pickup codes, offer expiry and automatic offer to the next household, walk-in registration, public board privacy, dealer data isolation, simulated SMS (all six message types, no duplicates, retry), admin access protection.
Also check desktop and phone layouts with screenshots, and the Nepali and English text of every screen.

### 5. Before real SMS or a real launch
- Clear or mark old unsent messages, or they may be sent.
- Add the SMS provider secrets (`SPARROW_TOKEN`, `SPARROW_FROM` or `TEXTBEE_API_KEY`) and set `SMS_PROVIDER`.
- Remove `DEMO_OTP` from the live settings.
- Test one real message end to end, and watch SMS cost (a household can get 4 or 5 messages).

### Done when
All checklist items pass, the open items above are fixed or written down as accepted, and `PHASES.md` lists what was tested and what was not.
