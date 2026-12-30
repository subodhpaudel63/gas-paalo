# Gas Paalo: phases and changes

| Phase | Scope | Status |
|---|---|---|
| 1 | Tracking, OTP, recovery | In code, not re-tested in full |
| 2 | Dealer auth and dashboard | In code, not re-tested in full |
| 3 | Admin and dealer approval | In code, not re-tested in full |
| 4 | SMS inbox and notifications | Done (2026-12-29) |
| 5 | Public board and UI/UX | Not started in this round |
| 6 | Security, database, end-to-end testing | Not started |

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

## Run and deploy
    npm install
    cp .dev.vars.example .dev.vars
    npm run db:local
    npm run dev
    npm run deploy        # after the README's D1 and secret setup

## Test by hand
With demo mode on, join 5 households and add 1 cylinder: the inbox shows an offer and 3 "turn is close" messages.
Verify the code for a "Collected" message. Reminder and expiry follow the offer deadline (`OFFER_HOURS`).

## Tested
Build, lint, and a local API run: the six message types, wrong and used codes, no duplicate messages,
failed send recorded, outdated message flagged.

**Not tested:** real Sparrow or TextBee delivery, the screens in a browser or on a phone, the Retry button.

## Differences and open items
- The PDF's Node/Express/MySQL stack is replaced by Workers and D1, as requested.
- The PDF's demo "Expire now" button was not found in the code. Its demo script needs it.
- Tracking tokens do not expire, though the improvement request asks for this (Phase 6).
- Before turning on real SMS, clear or mark old unsent messages, or they may be sent.
- A household can now get up to 4 or 5 messages, which affects SMS cost.
- Cancellations alone do not trigger "turn is close".
