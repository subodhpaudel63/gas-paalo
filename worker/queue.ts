import type { Board, Dealer, Lang } from '../shared/types'
import { isPersonName, isPhone, normalizePhone } from '../shared/types'
import { randomToken } from './auth'
import type { Env } from './env'
import { fail, text } from './http'
import { expiredNote, nearNote, reminderNote } from './notify'

const MAX_BATCH = 500
const DAY = 86_400_000
/** Stops one number from joining and cancelling over and over, which also sends an SMS each time. */
const JOINS_PER_DAY = 3
/** This many missed pickups in 30 days pauses the number for a week. */
const MISSED_LIMIT = 2

export const personName = (value: unknown) => {
  const name = text(value, 'name', 2, 80)
  return isPersonName(name) ? name : fail(400, 'name')
}

/** How long a number must wait after collecting before it can join any queue again. 0 turns it off. */
export const cooldownMs = (env: Env) => {
  const days = env.COOLDOWN_DAYS?.trim() ? Number(env.COOLDOWN_DAYS) : 30
  return (days >= 0 ? days : 30) * DAY
}
export const DEALERS = `SELECT d.id, d.name, d.area, d.lat, d.lng,
  (SELECT COALESCE(SUM(quantity),0) FROM stock_entries WHERE dealer_id=d.id) AS received,
  (SELECT COUNT(*) FROM requests WHERE dealer_id=d.id AND status='OFFERED') AS offered,
  (SELECT COUNT(*) FROM requests WHERE dealer_id=d.id AND status='COLLECTED') AS collected,
  (SELECT COUNT(*) FROM requests WHERE dealer_id=d.id AND status='WAITING') AS waiting
  FROM dealers d WHERE d.approved=1`

export const getDealer = async (env: Env, id: number) =>
  (await env.DB.prepare(`${DEALERS} AND d.id=?`).bind(id).first<Dealer>()) ?? fail(404, 'unavailable')

/**
 * Public board data. Fields are copied one by one, so a column added to DEALERS later cannot leak.
 * Available = received - offered - collected, the same rule the queue uses to allocate.
 */
export async function board(env: Env): Promise<Board> {
  const { results } = await env.DB.prepare(`${DEALERS} ORDER BY d.name`).all<Dealer>()
  return {
    updatedAt: Date.now(),
    dealers: results.map(d => ({ id: d.id, name: d.name, area: d.area, lat: d.lat, lng: d.lng, received: d.received, collected: d.collected, offered: d.offered,
      available: Math.max(0, d.received - d.offered - d.collected), waiting: d.waiting })),
  }
}

const codes = () => {
  const set = new Set<string>()
  while (set.size < MAX_BATCH) for (const n of crypto.getRandomValues(new Uint32Array(MAX_BATCH - set.size))) set.add(String(n % 1_000_000).padStart(6, '0'))
  return JSON.stringify([...set])
}

/**
 * Expires overdue offers, then offers free cylinders first come, first served.
 * A D1 batch is one transaction, so a cylinder cannot be given away twice.
 */
export async function sync(env: Env, dealerId: number) {
  const now = Date.now()
  const until = now + (Number(env.OFFER_HOURS) || 24) * 3_600_000
  await env.DB.batch([
    expiredNote(env, dealerId, now),
    env.DB.prepare(`UPDATE requests SET status='EXPIRED' WHERE dealer_id=? AND status='OFFERED' AND expires_at<=?`).bind(dealerId, now),
    env.DB.prepare(`WITH picked AS (
        SELECT id, row_number() OVER (ORDER BY id)-1 AS n FROM requests WHERE dealer_id=?1 AND status='WAITING' AND EXISTS (SELECT 1 FROM dealers WHERE id=?1 AND approved=1) ORDER BY id
        LIMIT max(0, min(${MAX_BATCH},
          (SELECT COALESCE(SUM(quantity),0) FROM stock_entries WHERE dealer_id=?1)
          - (SELECT COUNT(*) FROM requests WHERE dealer_id=?1 AND status IN ('OFFERED','COLLECTED')))))
      UPDATE requests SET status='OFFERED', offered_at=?2, expires_at=?3, pickup_code=json_extract(?4, '$['||picked.n||']')
      FROM picked WHERE requests.id=picked.id`).bind(dealerId, now, until, codes()),
    env.DB.prepare(`INSERT OR IGNORE INTO messages (request_id, kind, phone, body, created_at)
      SELECT r.id, 'offered', h.phone,
        CASE h.language WHEN 'ne' THEN 'ग्यास पालो: '||d.name||' मा सिलिन्डर तयार छ। कोड '||r.pickup_code||'। म्याद '
        ELSE 'Gas Paalo: cylinder ready at '||d.name||'. Code '||r.pickup_code||'. Collect by ' END
        || strftime('%Y-%m-%d %H:%M', r.expires_at/1000, 'unixepoch', '+345 minutes'), ?2
      FROM requests r JOIN households h ON h.id=r.household_id JOIN dealers d ON d.id=r.dealer_id
      WHERE r.dealer_id=?1 AND r.status='OFFERED'`).bind(dealerId, now),
    nearNote(env, dealerId, now),
    reminderNote(env, dealerId, now),
  ])
}

/** Says why a join was refused. */
async function refuse(env: Env, phone: string, now: number, device: string | null) {
  const row = await env.DB.prepare(`SELECT MAX(r.collected_at) AS collected, MAX(r.status IN ('WAITING','OFFERED')) AS active
    FROM requests r JOIN households h ON h.id=r.household_id WHERE h.phone=?`).bind(phone).first<{ collected: number | null; active: number | null }>()
  if (row?.active) fail(409, 'duplicate')
  const until = (row?.collected ?? 0) + cooldownMs(env)
  if (row?.collected && until > now) fail(409, 'cooldown', { until })
  const missed = await env.DB.prepare(`SELECT COUNT(*) AS n, MAX(r.expires_at) AS last FROM requests r JOIN households h ON h.id=r.household_id
    WHERE h.phone=? AND r.status='EXPIRED' AND r.expires_at>?`).bind(phone, now - 30 * DAY).first<{ n: number; last: number }>()
  if (missed && missed.n >= MISSED_LIMIT && missed.last > now - 7 * DAY) fail(409, 'noshow', { until: missed.last + 7 * DAY })
  if (device && await env.DB.prepare(`SELECT 1 FROM requests WHERE device=? AND (status IN ('WAITING','OFFERED') OR (status='COLLECTED' AND collected_at>?))`)
    .bind(device, now - cooldownMs(env)).first()) fail(409, 'device')
  fail(429, 'limit')
}

export async function join(env: Env, dealerId: number, input: Record<string, unknown>, device: string | null = null) {
  const name = personName(input.name)
  const phone = normalizePhone(String(input.phone ?? ''))
  if (!isPhone(phone)) fail(400, 'phone')
  const language: Lang = input.language === 'en' ? 'en' : 'ne'
  const dealer = await getDealer(env, dealerId)
  await sync(env, dealerId)
  const token = randomToken()
  const link = `${env.APP_URL}/#/request/${token}`
  const message = language === 'ne' ? `ग्यास पालो: ${dealer.name} मा तपाईं पालोमा हुनुहुन्छ। ${link}` : `Gas Paalo: you joined the queue at ${dealer.name}. ${link}`
  const now = Date.now()
  let added = 0
  try {
    // The limits sit inside the INSERT, in the same transaction, so parallel requests cannot slip past them.
    const [, request] = await env.DB.batch([
      env.DB.prepare(`INSERT INTO households (name, phone, language) VALUES (?1,?2,?3) ON CONFLICT(phone) DO UPDATE SET name=?1, language=?3
        WHERE NOT EXISTS (SELECT 1 FROM requests WHERE household_id=households.id AND status IN ('WAITING','OFFERED'))`).bind(name, phone, language),
      env.DB.prepare(`INSERT INTO requests (token, household_id, dealer_id, created_at, device) SELECT ?1, h.id, ?2, ?3, ?7 FROM households h WHERE h.phone=?4
        AND NOT EXISTS (SELECT 1 FROM requests WHERE household_id=h.id AND status='COLLECTED' AND collected_at>?5)
        AND (SELECT COUNT(*) FROM requests WHERE household_id=h.id AND created_at>?6) < ${JOINS_PER_DAY}
        AND NOT EXISTS (SELECT 1 FROM requests WHERE household_id=h.id AND status='EXPIRED' AND expires_at>?8
          AND (SELECT COUNT(*) FROM requests WHERE household_id=h.id AND status='EXPIRED' AND expires_at>?9) >= ${MISSED_LIMIT})
        AND NOT EXISTS (SELECT 1 FROM requests WHERE device=?7 AND (status IN ('WAITING','OFFERED') OR (status='COLLECTED' AND collected_at>?5)))`)
        .bind(token, dealerId, now, phone, now - cooldownMs(env), now - DAY, device, now - 7 * DAY, now - 30 * DAY),
      env.DB.prepare(`INSERT INTO messages (request_id, kind, phone, body, created_at) SELECT id, 'joined', ?, ?, ? FROM requests WHERE token=?`).bind(phone, message, now, token),
    ])
    added = request.meta.changes
  } catch (error) {
    if (String(error).includes('UNIQUE')) fail(409, 'duplicate')
    throw error
  }
  if (!added) await refuse(env, phone, now, device)
  await sync(env, dealerId)
  return { token }
}
