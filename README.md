# Gas Paalo
React + TypeScript front end, Cloudflare Worker API, D1 database.

    src/       screens (features/), shared UI (components/), helpers (lib/)
    worker/    routes (index), queue rules (queue), auth, sms
    shared/    types and checks used by both
    migrations/

## Local
    npm install
    cp .dev.vars.example .dev.vars
    npm run db:local
    npm run dev

## Deploy
    npx wrangler d1 create gas-paalo      # put the id in wrangler.jsonc
    npm run db:remote
    npx wrangler secret put ADMIN_TOKEN
    # set APP_URL and SMS_PROVIDER (sparrow | textbee) in wrangler.jsonc, add that provider's secrets
    npm run deploy

## Approve a dealer
    curl -X POST $APP_URL/api/admin/approve -H "authorization: Bearer $ADMIN_TOKEN" \
      -H "content-type: application/json" -d '{"phone":"98XXXXXXXX"}'
