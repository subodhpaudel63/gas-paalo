import { isPhone, normalizePhone } from '../shared/types'
import { checkPassword, hashPassword } from './auth'
import type { Env } from './env'
import { fail } from './http'
import { send, smsEnabled } from './sms'

const phoneOf = (value: unknown) => {
  const phone = normalizePhone(String(value ?? ''))
  return isPhone(phone) ? phone : fail(400, 'phone')
}

export async function requestOtp(env: Env, input: Record<string, unknown>) {
  const phone = phoneOf(input.phone)
  const demo = env.DEMO_OTP === 'true'
  if (!demo && !smsEnabled(env)) fail(503, 'sms')
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0')
  const now = Date.now()
  // One code per phone per minute.
  const res = await env.DB.prepare(`INSERT INTO otps (phone, code_hash, sent_at, expires_at) VALUES (?1,?2,?3,?4)
    ON CONFLICT(phone) DO UPDATE SET code_hash=?2, sent_at=?3, expires_at=?4, attempts=0 WHERE sent_at<=?3-60000`)
    .bind(phone, await hashPassword(code), now, now + 300_000).run()
  if (!res.meta.changes) fail(429, 'slow')
  if (demo) return { demoCode: code }
  try {
    await send(env, phone, `Gas Paalo code: ${code}`)
  } catch {
    await env.DB.prepare('DELETE FROM otps WHERE phone=?').bind(phone).run()
    fail(503, 'sms')
  }
  return {}
}

/** Returns the verified phone. A code works once and allows five tries. */
export async function verifyOtp(env: Env, input: Record<string, unknown>) {
  const phone = phoneOf(input.phone)
  const row = await env.DB.prepare('UPDATE otps SET attempts=attempts+1 WHERE phone=? AND expires_at>? AND attempts<5 RETURNING code_hash')
    .bind(phone, Date.now()).first<{ code_hash: string }>()
  if (!row || !(await checkPassword(String(input.otp ?? '').trim(), row.code_hash))) return fail(401, 'otp')
  const used = await env.DB.prepare('DELETE FROM otps WHERE phone=? AND code_hash=?').bind(phone, row.code_hash).run()
  return used.meta.changes ? phone : fail(401, 'otp')
}
