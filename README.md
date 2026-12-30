# Gas Paalo
A fair, first-come-first-served gas cylinder queue for Nepal.
React + TypeScript front end, Cloudflare Worker API, Cloudflare D1 (SQLite) database. See `PHASES.md` for what each phase added and what comes next.

    src/        screens (features/), shared UI (components/), helpers (lib/)
    worker/     API routes (index), queue rules (queue), auth, otp, sms, notify, admin
    shared/     types and checks used by both
    migrations/ numbered SQL files, applied in order

## Pages
| Address | Who | What |
|---|---|---|
| `/#/` | Household | Join a queue (OTP) |
| `/#/track` | Household | Find my queue by phone and OTP |
| `/#/request/<token>` | Household | Position, pickup code, deadline, cancel, report a problem |
| `/#/dealer` | Dealer | Register, log in, stock, pickup check, walk-ins, queue, SMS inbox, account |
| `/#/board` | Everyone | Public board (counts only, no login) |
| `/#/admin` | Admin | Dealers, complaints, activity (enter `ADMIN_TOKEN`) |

## Requirements
- Node.js 20 or newer and npm
- A Cloudflare account (free plan works) and the D1 database you already created

## Run on your computer
1. Install:

       npm install

2. Create the local settings file and edit it:

       cp .dev.vars.example .dev.vars

   | Name | Meaning |
   |---|---|
   | `DEMO_OTP=true` | Shows the OTP and SMS text on screen, no SMS service needed. For local and demo use only |
   | `ADMIN_TOKEN` | A long random string. You type it on the admin page |
   | `SPARROW_TOKEN`, `SPARROW_FROM`, `TEXTBEE_API_KEY` | Only for real SMS. Leave empty locally |

3. Create the tables in the local database (run again after any new migration):

       npm run db:local

   This uses a local copy of D1 stored in `.wrangler/`. It does not touch your Cloudflare database. To start from empty, stop the server and delete the `.wrangler` folder, then run the command again.

4. Start:

       npm run dev

   Open the address it prints (usually http://localhost:5173).

5. Check your code before deploying:

       npm run lint
       npm run build

## Supplier pages and map (phase 6 work)
Suppliers use `/#/supplier/register` and `/#/supplier/login` (`/#/dealer` redirects). The public board has area filters, a supplier heat map and "near me".
Run `npm run db:local` (or `db:remote` before deploying) for migration 0005. `npm run db:seed` adds fake local suppliers. Security headers are in `public/_headers`.

## Try the whole flow locally
1. Open `/#/dealer`, choose **Register a new dealer**, and register.
2. Approve the dealer (the dealer cannot log in before this). In another terminal:

       curl -X POST http://localhost:5173/api/admin/approve \
         -H "authorization: Bearer YOUR_ADMIN_TOKEN" \
         -H "content-type: application/json" -d '{"phone":"98XXXXXXXX"}'

   Or open `/#/admin`, enter the token and press **Approve**.
3. Log in as the dealer and **Add stock**.
4. In a private window open `/#/`, join with a name and phone, and read the code shown on screen (demo mode).
5. The household page shows the pickup code. Enter it under **Verify pickup** on the dealer page.
6. Look at `/#/board` and the SMS inbox at the bottom of the dealer page.

## Deploy to Cloudflare
You already have the D1 database. These are the steps from there.

1. Log in:

       npx wrangler login

2. Open `wrangler.jsonc`, find `d1_databases`, and set:
   - `database_id` to the id of your D1 database (Cloudflare dashboard, Storage and databases, D1, your database). Or run `npx wrangler d1 list` to see it.
   - `database_name` to your database's name. The npm scripts `db:local` and `db:remote` in `package.json` use the name `gas-paalo`, so either keep that name or change it in both scripts.

3. Set the public address and options in the `vars` block of `wrangler.jsonc`:

   | Name | Value |
   |---|---|
   | `APP_URL` | Your live address, for example `https://gas-paalo.your-name.workers.dev` (no trailing slash). It is used in SMS links |
   | `OFFER_HOURS` | How long a household has to collect (default 24) |
   | `COOLDOWN_DAYS` | Days a number must wait after collecting before it can join any queue again (default 30, `0` turns it off) |
   | `SMS_PROVIDER` | `none` (default), `sparrow` or `textbee` |

4. Create the tables in your Cloudflare database (run again after any new migration):

       npm run db:remote

5. Add the secrets. Each command asks you to type the value:

       npx wrangler secret put ADMIN_TOKEN

   For real SMS, also add the secrets for your provider: `SPARROW_TOKEN` and `SPARROW_FROM` for Sparrow, or `TEXTBEE_API_KEY` for TextBee. Never put secrets in `wrangler.jsonc` or in front-end code.

6. Build and publish:

       npm run deploy

   Wrangler prints the live address. Put it in `APP_URL` (step 3) and run `npm run deploy` once more if it was different.

7. Approve your first dealer (the dealer registers on `/#/dealer`, then you run):

       curl -X POST https://YOUR-ADDRESS/api/admin/approve \
         -H "authorization: Bearer $ADMIN_TOKEN" \
         -H "content-type: application/json" -d '{"phone":"98XXXXXXXX"}'

   Or use `/#/admin`.

The deploy also sets up the scheduled job that runs every minute. It expires old offers, offers the cylinder to the next household, and sends reminders and queued SMS.

### Demo on the live address (hackathon)
Without an SMS service, add `DEMO_OTP` as a plain variable in the `vars` block of `wrangler.jsonc` (`"DEMO_OTP": "true"`) and deploy. The OTP and messages then show on screen. Anyone can see codes in this mode, so use it for demos only and remove it before real use.

### Real SMS
Set `SMS_PROVIDER` to `sparrow` or `textbee`, add that provider's secrets, remove `DEMO_OTP`, deploy, and send one test message. Messages that were queued while SMS was off may be sent when you switch it on, so clear them first (see `PHASES.md`).

## Updating later
- New code: `npm run deploy`.
- New migration file in `migrations/`: `npm run db:remote` first, then deploy.
- Look at live logs: `npx wrangler tail`.

## Common problems
| Problem | Fix |
|---|---|
| "no such table" | Run `npm run db:local` (local) or `npm run db:remote` (live) |
| Dealer cannot log in, "waiting for approval" | Approve the dealer (admin page or the curl command) |
| "SMS is unavailable" when joining | Turn on `DEMO_OTP=true`, or set up an SMS provider |
| Admin page says wrong token | `ADMIN_TOKEN` in `.dev.vars` (local) or the secret (live) must match what you type. Restart `npm run dev` after editing `.dev.vars` |
| A number that just collected cannot join again | This is the cooldown. For local testing put `COOLDOWN_DAYS=0` in `.dev.vars` |
| "Too many tries" | The rate limit allows 10 requests a minute per address and route. Wait a minute |
| Migration command cannot find the database | `database_name` in `wrangler.jsonc` and in the `db:` scripts must match your D1 name |
