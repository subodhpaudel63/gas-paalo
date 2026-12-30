import type { Env } from './env'
import { STALE } from './notify'

export const smsEnabled = (env: Env) => env.SMS_PROVIDER === 'sparrow' || env.SMS_PROVIDER === 'textbee'

export async function send(env: Env, phone: string, message: string) {
  const res = env.SMS_PROVIDER === 'sparrow'
    ? await fetch('https://api.sparrowsms.com/v2/sms/', { method: 'POST', body: new URLSearchParams({ token: env.SPARROW_TOKEN!, from: env.SPARROW_FROM!, to: phone, text: message }) })
    : await fetch('https://api.textbee.dev/api/v1/gateway/send-sms', { method: 'POST', headers: { 'x-api-key': env.TEXTBEE_API_KEY!, 'content-type': 'application/json' }, body: JSON.stringify({ recipients: [`+977${phone}`], message }) })
  if (!res.ok) throw new Error(`SMS ${res.status}`)
}

/** Sends queued messages. Rows are claimed first so parallel runs cannot double-send. */
export async function flushSms(env: Env) {
  if (!smsEnabled(env)) return
  const now = Date.now()
  const { results } = await env.DB.prepare(`UPDATE messages SET claimed_at=?1, attempts=attempts+1 WHERE id IN
    (SELECT m.id FROM messages m JOIN requests r ON r.id=m.request_id
      WHERE m.sent_at IS NULL AND m.attempts<3 AND m.claimed_at<?1-120000 AND NOT ${STALE} ORDER BY m.id LIMIT 20)
    RETURNING id, phone, body`).bind(now).all<{ id: number; phone: string; body: string }>()
  for (const m of results) {
    try {
      await send(env, m.phone, m.body)
      await env.DB.prepare('UPDATE messages SET sent_at=? WHERE id=?').bind(Date.now(), m.id).run()
    } catch (error) {
      console.error(error)
      await env.DB.prepare('UPDATE messages SET last_error=? WHERE id=?').bind(String(error).slice(0, 100), m.id).run()
    }
  }
}
