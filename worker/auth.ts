import type { Env } from './env'
import { fail } from './http'

const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map(n => n.toString(16).padStart(2, '0')).join('')
const sha = async (s: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
export const randomToken = () => hex(crypto.getRandomValues(new Uint8Array(24)))

export async function hashPassword(password: string, salt = randomToken()) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 100_000, salt: new TextEncoder().encode(salt) }, key, 256)
  return `${salt}:${hex(bits)}`
}
export const checkPassword = async (password: string, stored: string) => (await hashPassword(password, stored.split(':')[0])) === stored

const cookie = (value: string, maxAge: number) => `session=${value}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAge}`
const read = (req: Request) => req.headers.get('cookie')?.match(/(?:^|; )session=([a-f0-9]+)/)?.[1] ?? ''

export async function startSession(env: Env, dealerId: number) {
  const token = randomToken()
  await env.DB.prepare('INSERT INTO sessions VALUES (?,?,?)').bind(await sha(token), dealerId, Date.now() + 43_200_000).run()
  return cookie(token, 43_200)
}
export async function endSession(env: Env, req: Request) {
  await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha(read(req))).run()
  return cookie('', 0)
}
export async function requireDealer(env: Env, req: Request) {
  const row = await env.DB.prepare('SELECT d.id FROM sessions s JOIN dealers d ON d.id=s.dealer_id WHERE s.token_hash=? AND s.expires_at>? AND d.approved=1')
    .bind(await sha(read(req)), Date.now()).first<{ id: number }>()
  return row ? row.id : fail(401, 'login')
}
