import { checkPassword, hashPassword, startSession } from './auth'
import type { Env } from './env'
import { fail, text } from './http'
import { STALE } from './notify'

/** Allows five password tries per phone in 15 minutes. Counted before checking, so parallel guesses count too. */
export async function countAttempt(env: Env, phone: string) {
  const row = await env.DB.prepare(`INSERT INTO login_attempts VALUES (?1,1,?2+900000) ON CONFLICT(phone) DO UPDATE SET
    count=CASE WHEN reset_at<=?2 THEN 1 ELSE count+1 END, reset_at=CASE WHEN reset_at<=?2 THEN ?2+900000 ELSE reset_at END RETURNING count`)
    .bind(phone, Date.now()).first<{ count: number }>()
  if (row!.count > 5) fail(429, 'locked')
}
export const clearAttempts = (env: Env, phone: string) => env.DB.prepare('DELETE FROM login_attempts WHERE phone=?').bind(phone).run()

export async function changePassword(env: Env, id: number, input: Record<string, unknown>) {
  const next = text(input.next, 'password', 8, 100)
  const dealer = (await env.DB.prepare('SELECT phone, password_hash FROM dealers WHERE id=?').bind(id).first<{ phone: string; password_hash: string }>())!
  await countAttempt(env, dealer.phone)
  // Same normalising as signup and login.
  if (!(await checkPassword(text(input.current, 'credentials', 8, 100), dealer.password_hash))) fail(400, 'credentials')
  await clearAttempts(env, dealer.phone)
  await env.DB.batch([
    env.DB.prepare('UPDATE dealers SET password_hash=? WHERE id=?').bind(await hashPassword(next), id),
    env.DB.prepare('DELETE FROM sessions WHERE dealer_id=?').bind(id),
  ])
  return startSession(env, id)
}

export async function history(env: Env, id: number) {
  const [profile, expired, stock, messages] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare('SELECT phone FROM dealers WHERE id=?').bind(id),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM requests WHERE dealer_id=? AND status='EXPIRED'`).bind(id),
    env.DB.prepare('SELECT id, quantity, created_at AS createdAt FROM stock_entries WHERE dealer_id=? ORDER BY id DESC LIMIT 20').bind(id),
    env.DB.prepare(`SELECT m.id, m.request_id AS requestId, m.body, m.created_at AS createdAt, m.sent_at AS sentAt, m.attempts, m.last_error AS error,
      r.pickup_code AS code, r.token, m.kind, h.name, ${STALE} AS stale FROM messages m JOIN requests r ON r.id=m.request_id
      JOIN households h ON h.id=r.household_id WHERE r.dealer_id=? ORDER BY m.id DESC LIMIT 50`).bind(id),
  ])
  // Outside demo mode a dealer must not learn a code or a tracking link from the history.
  const demo = env.DEMO_OTP === 'true'
  return {
    phone: profile.results[0].phone, expired: expired.results[0].n, stock: stock.results, demo,
    messages: messages.results.map(({ code, token, ...m }) => {
      let body = String(m.body)
      if (!demo) {
        body = body.replaceAll(String(token), '••••')
        if (code) body = body.replaceAll(String(code), '••••••')
      }
      return { ...m, body }
    }),
  }
}

export async function retryMessage(env: Env, id: number, messageId: number) {
  const res = await env.DB.prepare(`UPDATE messages SET attempts=0, claimed_at=0, last_error=NULL WHERE id=? AND sent_at IS NULL AND attempts>=3
    AND request_id IN (SELECT id FROM requests WHERE dealer_id=?)`).bind(messageId, id).run()
  return res.meta.changes ? { ok: true } : fail(404, 'missing')
}
