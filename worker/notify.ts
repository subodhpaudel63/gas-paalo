import type { Env } from './env'

const REMIND_MS = 3 * 3_600_000
const WHEN = `strftime('%Y-%m-%d %H:%M', r.expires_at/1000, 'unixepoch', '+345 minutes')`

/** Unsent messages that no longer describe the request. */
export const STALE = `((m.kind IN ('offered','reminder') AND r.status<>'OFFERED') OR (m.kind='near' AND r.status<>'WAITING'))`

/** ?1 is the dealer, ?2 is now. UNIQUE (request_id, kind) makes retries harmless. */
const note = (env: Env, dealerId: number, now: number, kind: string, ne: string, en: string, where: string) =>
  env.DB.prepare(`INSERT OR IGNORE INTO messages (request_id, kind, phone, body, created_at)
    SELECT r.id, '${kind}', h.phone, CASE h.language WHEN 'ne' THEN ${ne} ELSE ${en} END, ?2
    FROM requests r JOIN households h ON h.id=r.household_id JOIN dealers d ON d.id=r.dealer_id
    WHERE r.dealer_id=?1 AND ${where}`).bind(dealerId, now)

// Run before offers are expired, so old expired records are never messaged.
export const expiredNote = (env: Env, id: number, now: number) => note(env, id, now, 'expired',
  `'ग्यास पालो: '||d.name||' मा तपाईंको सिलिन्डर लिने म्याद सकियो। फेरि पालोमा बस्न सक्नुहुन्छ।'`,
  `'Gas Paalo: your pickup time at '||d.name||' has expired. You can join the queue again.'`,
  `r.status='OFFERED' AND r.expires_at<=?2`)

export const reminderNote = (env: Env, id: number, now: number) => note(env, id, now, 'reminder',
  `'ग्यास पालो: सम्झना, '||d.name||' बाट सिलिन्डर लिनुहोस्। कोड '||r.pickup_code||'। म्याद '||${WHEN}`,
  `'Gas Paalo: reminder to collect from '||d.name||'. Code '||r.pickup_code||'. Deadline '||${WHEN}`,
  `r.status='OFFERED' AND r.expires_at>?2 AND r.expires_at<=?2+${REMIND_MS} AND ?2>=(r.offered_at+r.expires_at)/2`)

// Sent once, to the next three households, when offers have just moved the queue.
export const nearNote = (env: Env, id: number, now: number) => note(env, id, now, 'near',
  `'ग्यास पालो: '||d.name||' मा तपाईंको पालो नजिक आयो।'`,
  `'Gas Paalo: your turn is close at '||d.name||'.'`,
  `r.status='WAITING' AND EXISTS (SELECT 1 FROM requests o WHERE o.dealer_id=?1 AND o.offered_at=?2)
    AND (SELECT COUNT(*) FROM requests q WHERE q.dealer_id=?1 AND q.status='WAITING' AND q.id<=r.id)<=3`)

export const collectedNote = (env: Env, id: number, now: number) => note(env, id, now, 'collected',
  `'ग्यास पालो: '||d.name||' बाट सिलिन्डर लिएको पुष्टि भयो। धन्यवाद।'`,
  `'Gas Paalo: collection confirmed at '||d.name||'. Thank you.'`,
  `r.status='COLLECTED' AND r.collected_at=?2`)

export const REMINDER_DUE = `SELECT DISTINCT dealer_id AS id FROM requests WHERE status='OFFERED' AND expires_at<=?+${REMIND_MS}`
