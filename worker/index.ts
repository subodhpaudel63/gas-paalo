import { inPokhara } from '../shared/pokhara'
import { AREAS } from '../shared/pokhara'
import { isPhone, isShopName, normalizePhone } from '../shared/types'
import { checkPassword, endSession, hashPassword, randomToken, requireDealer, startSession } from './auth'
import { adminAction, overview } from './admin'
import { changePassword, clearAttempts, countAttempt, history, retryMessage } from './dealer'
import type { Env } from './env'
import { body, fail, HttpError, text } from './http'
import { collectedNote, REMINDER_DUE } from './notify'
import { board, cooldownMs, DEALERS, getDealer, join, personName, sync } from './queue'
import { requestOtp, verifyOtp } from './otp'
import { flushSms, smsEnabled } from './sms'
import { notifyDealer, QueueRoom } from './realtime'

export { QueueRoom }

/** A pin is optional. If given it must be inside Pokhara. */
function pin(input: Record<string, unknown>): [number | null, number | null] {
  if (!input.lat && !input.lng) return [null, null]
  const lat = Number(input.lat), lng = Number(input.lng)
  return inPokhara(lat, lng) ? [lat, lng] : fail(400, 'invalid')
}

const areaName = (value: unknown) => AREAS.find(a => a.en === value)?.en ?? fail(400, 'area')
const shopName = (value: unknown) => {
  const name = text(value, 'shopName')
  return isShopName(name) ? name : fail(400, 'shopName')
}

async function route(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const path = new URL(req.url).pathname.slice('/api'.length)
  const is = (method: string, p: string) => req.method === method && path === p
  const limit = async () => {
    const { success } = await env.LIMITER.limit({ key: `${path}:${req.headers.get('cf-connecting-ip')}` })
    if (!success) fail(429, 'slow')
  }
  const ok = (data: unknown = { ok: true }, headers?: HeadersInit) => Response.json(data, { headers })

  // Browsers send Origin on POSTs: refuse those from other sites.
  const origin = req.headers.get('origin')
  if (req.method === 'POST' && origin && origin !== new URL(req.url).origin) fail(403, 'invalid')

  // Public and read-only: no login, and no personal data in the answer.
  if (is('GET', '/board')) return ok(await board(env))
  if (is('GET', '/dealers')) return ok((await env.DB.prepare(`${DEALERS} ORDER BY d.name`).all()).results)

  // Live updates. The socket only ever carries a "changed" ping, never queue data or pickup codes;
  // the client reacts by refetching the exact REST endpoint it already has permission to read.
  const wsToken = path.match(/^\/ws\/request\/([a-f0-9]{48})$/)?.[1]
  if (wsToken && req.headers.get('upgrade') === 'websocket') {
    const row = await env.DB.prepare('SELECT dealer_id AS dealerId FROM requests WHERE token=?').bind(wsToken).first<{ dealerId: number }>()
    if (!row) return fail(404, 'missing')
    return env.QUEUE_ROOM.get(env.QUEUE_ROOM.idFromName(`d:${row.dealerId}`)).fetch(new Request('https://do/connect', req))
  }
  if (is('GET', '/ws/dealer') && req.headers.get('upgrade') === 'websocket') {
    const id = await requireDealer(env, req)
    return env.QUEUE_ROOM.get(env.QUEUE_ROOM.idFromName(`d:${id}`)).fetch(new Request('https://do/connect', req))
  }
  if (is('POST', '/otp')) {
    await limit()
    return ok(await requestOtp(env, await body(req)))
  }
  if (is('POST', '/track')) {
    await limit()
    const phone = await verifyOtp(env, await body(req))
    const row = await env.DB.prepare(`SELECT r.token, r.dealer_id AS dealerId FROM requests r JOIN households h ON h.id=r.household_id
      WHERE h.phone=? ORDER BY r.status IN ('WAITING','OFFERED') DESC, r.id DESC LIMIT 1`).bind(phone).first<{ token: string; dealerId: number }>()
    if (!row) return fail(404, 'noRequest')
    await sync(env, row.dealerId)
    notifyDealer(env, ctx, row.dealerId, 'queue')
    return ok({ token: row.token })
  }
  if (is('POST', '/join')) {
    await limit()
    const input = await body(req)
    // Check everything else first, so a mistake does not use up the code.
    personName(input.name)
    const dealerId = Number(input.dealerId)
    await getDealer(env, dealerId)
    await verifyOtp(env, input)
    // One household per phone handset too: a second SIM in the same browser does not get a second cylinder.
    const known = req.headers.get('cookie')?.match(/(?:^|; )device=([a-f0-9]{48})/)?.[1]
    const device = known ?? randomToken()
    const result = await join(env, dealerId, input, device)
    notifyDealer(env, ctx, dealerId, 'queue')
    return ok(result, { 'set-cookie': `device=${device}; HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=31536000` })
  }
  const complaint = path.match(/^\/requests\/([a-f0-9]{48})\/complaint$/)?.[1]
  if (complaint && req.method === 'POST') {
    await limit()
    const message = text((await body(req)).message, 'complaint', 10, 500)
    const res = await env.DB.prepare('INSERT OR IGNORE INTO complaints (request_id, body, created_at) SELECT id, ?, ? FROM requests WHERE token=?')
      .bind(message, Date.now(), complaint).run()
    return res.meta.changes ? ok() : fail(409, 'complained')
  }
  const [, token, action] = path.match(/^\/requests\/([a-f0-9]{48})(\/cancel)?$/) ?? []
  if (token && action && req.method === 'POST') {
    await body(req)
    const row = await env.DB.prepare(`UPDATE requests SET status='CANCELLED' WHERE token=? AND status='WAITING' RETURNING dealer_id AS dealerId`).bind(token).first<{ dealerId: number }>()
    if (!row) return fail(409, 'notWaiting')
    notifyDealer(env, ctx, row.dealerId, 'queue')
    return ok()
  }
  if (token && !action && req.method === 'GET') {
    const row = await env.DB.prepare(`SELECT r.status, d.name AS dealerName, r.expires_at AS expiresAt,
      CASE WHEN r.status='OFFERED' THEN r.pickup_code END AS code,
      CASE WHEN r.status='WAITING' THEN (SELECT COUNT(*) FROM requests q WHERE q.dealer_id=r.dealer_id AND q.status='WAITING' AND q.id<=r.id) END AS position,
      (SELECT MAX(collected_at) FROM requests c WHERE c.household_id=r.household_id) AS lastCollected
      FROM requests r JOIN dealers d ON d.id=r.dealer_id WHERE r.token=?`).bind(token).first<{ lastCollected: number | null }>()
    if (!row) return fail(404, 'missing')
    const { lastCollected, ...view } = row
    return ok({ ...view, joinAfter: lastCollected ? lastCollected + cooldownMs(env) : null })
  }

  if (is('POST', '/dealer/signup') || is('POST', '/dealer/login')) {
    await limit()
    const input = await body(req)
    const phone = normalizePhone(String(input.phone ?? ''))
    if (!isPhone(phone)) fail(400, 'phone')
    const password = text(input.password, 'password', 8, 100)
    if (path === '/dealer/signup') {
      if (!/\p{L}/u.test(password) || !/\p{N}/u.test(password)) fail(400, 'weak')
      const res = await env.DB.prepare('INSERT OR IGNORE INTO dealers (name, area, phone, password_hash, created_at, lat, lng) VALUES (?,?,?,?,?,?,?)')
        .bind(shopName(input.name), areaName(input.area), phone, await hashPassword(password), Date.now(), ...pin(input)).run()
      return res.meta.changes ? ok() : fail(409, 'exists')
    }
    await countAttempt(env, phone)
    const dealer = await env.DB.prepare('SELECT id, password_hash, approved, blocked FROM dealers WHERE phone=?').bind(phone).first<{ id: number; password_hash: string; approved: number; blocked: string | null }>()
    // Hash even for an unknown phone, so response time does not reveal who is registered.
    const match = await checkPassword(password, dealer?.password_hash ?? 'none:none')
    if (!dealer || !match) return fail(401, 'credentials')
    await clearAttempts(env, phone)
    if (!dealer.approved) fail(403, dealer.blocked?.toLowerCase() ?? 'pending')
    return ok({ ok: true }, { 'set-cookie': await startSession(env, dealer.id) })
  }
  if (is('POST', '/dealer/logout')) return ok({ ok: true }, { 'set-cookie': await endSession(env, req) })

  if (path.startsWith('/admin/')) {
    await limit()
    if (!env.ADMIN_TOKEN || req.headers.get('authorization') !== `Bearer ${env.ADMIN_TOKEN}`) fail(401, 'admin')
  }
  if (is('GET', '/admin/overview')) return ok(await overview(env))
  if (is('POST', '/admin/action')) return ok(await adminAction(env, await body(req)))
  if (is('POST', '/admin/approve')) {
    const res = await env.DB.prepare('UPDATE dealers SET approved=1, blocked=NULL WHERE phone=?').bind(normalizePhone(String((await body(req)).phone))).run()
    return res.meta.changes ? ok() : fail(404, 'missing')
  }

  if (!path.startsWith('/dealer/')) fail(404, 'missing')
  const id = await requireDealer(env, req)
  if (is('GET', '/dealer/queue')) {
    await sync(env, id)
    const { results } = await env.DB.prepare(`SELECT r.id, h.name, h.phone, r.status, r.created_at AS createdAt, r.expires_at AS expiresAt
      FROM requests r JOIN households h ON h.id=r.household_id WHERE r.dealer_id=?
      ORDER BY r.status IN ('WAITING','OFFERED') DESC, r.id LIMIT 500`).bind(id).all()
    return ok({ dealer: await getDealer(env, id), rows: results, smsEnabled: smsEnabled(env), ...await history(env, id) })
  }
  if (req.method !== 'POST') fail(404, 'missing')
  const input = await body(req)
  if (path === '/dealer/password') {
    await limit()
    return ok({ ok: true }, { 'set-cookie': await changePassword(env, id, input) })
  }
  if (path === '/dealer/location') {
    await env.DB.prepare('UPDATE dealers SET area=?, lat=?, lng=? WHERE id=?').bind(areaName(input.area), ...pin(input), id).run()
    return ok()
  }
  if (path === '/dealer/retry') return ok(await retryMessage(env, id, Number(input.id)))
  if (path === '/dealer/walkin') {
    const result = await join(env, id, input)
    notifyDealer(env, ctx, id, 'queue')
    return ok(result)
  }
  if (path === '/dealer/stock') {
    const quantity = Number(input.quantity)
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 500) fail(400, 'quantity')
    // A repeated submit_token is ignored, so a double click counts once.
    await env.DB.prepare('INSERT OR IGNORE INTO stock_entries (dealer_id, quantity, submit_token, created_at) VALUES (?,?,?,?)')
      .bind(id, quantity, text(input.submitToken, 'invalid', 36, 36), Date.now()).run()
    await sync(env, id)
    notifyDealer(env, ctx, id, 'queue')
    return ok()
  }
  if (path === '/dealer/verify') {
    await limit()
    const now = Date.now()
    const [res] = await env.DB.batch([env.DB.prepare(`UPDATE requests SET status='COLLECTED', collected_at=?1 WHERE dealer_id=?2 AND pickup_code=?3 AND status='OFFERED' AND expires_at>?1`)
      .bind(now, id, String(input.code).trim()), collectedNote(env, id, now)])
    if (!res.meta.changes) return fail(409, 'wrongCode')
    notifyDealer(env, ctx, id, 'queue')
    return ok()
  }
  return fail(404, 'missing')
}

export default {
  async fetch(req, env, ctx) {
    try {
      const res = await route(req, env, ctx)
      if (res.status === 101) return res // WebSocket upgrade: headers are fixed by the handshake, leave it untouched
      if (req.method === 'POST') ctx.waitUntil(flushSms(env))
      res.headers.set('cache-control', 'no-store')
      return res
    } catch (error) {
      if (error instanceof HttpError) return Response.json({ error: error.message, ...error.data }, { status: error.status })
      console.error(error)
      // An out-of-date database gets its own message, so the cause is visible on screen.
      if (/no such (table|column)/.test(String(error))) return Response.json({ error: 'setup' }, { status: 500 })
      return Response.json({ error: 'server' }, { status: 500 })
    }
  },
  async scheduled(_event, env, ctx) {
    const { results } = await env.DB.prepare(REMINDER_DUE).bind(Date.now()).all<{ id: number }>()
    for (const { id } of results) { await sync(env, id); notifyDealer(env, ctx, id, 'queue') }
    await env.DB.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(Date.now()).run()
    await flushSms(env)
  },
} satisfies ExportedHandler<Env>
