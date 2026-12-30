import type { Env } from './env'

/**
 * One QueueRoom per dealer (DO id = `d:<dealerId>`).
 * Holds NO business state — D1 stays the single source of truth.
 * Connected sockets are only ever told "something changed"; clients
 * react by refetching the same REST endpoint they already poll.
 * That keeps the protocol duplicate-proof and race-free: a client that
 * gets the same "changed" notice twice (or misses one entirely while
 * reconnecting) still ends up re-reading the real state from D1.
 */
export class QueueRoom {
  constructor(private state: DurableObjectState) {}

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url)

    if (url.pathname === '/connect') {
      if (req.headers.get('upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 })
      const pair = new WebSocketPair()
      // Hibernation API: the DO can be evicted between events and still wake up to deliver them.
      this.state.acceptWebSocket(pair[1])
      return new Response(null, { status: 101, webSocket: pair[0] })
    }

    if (url.pathname === '/notify' && req.method === 'POST') {
      const { kind } = await req.json<{ kind: string }>().catch(() => ({ kind: 'queue' }))
      const payload = JSON.stringify({ type: 'changed', kind, at: Date.now() })
      for (const ws of this.state.getWebSockets()) {
        try { ws.send(payload) } catch { /* socket is closing; ignore */ }
      }
      return new Response(null, { status: 204 })
    }

    return new Response('not found', { status: 404 })
  }

  // Required by the hibernation API. Clients never need to send anything but a
  // keepalive ping; anything else is ignored rather than trusted as input.
  webSocketMessage(ws: WebSocket, message: ArrayBuffer | string) {
    if (message === 'ping') ws.send('pong')
  }

  webSocketClose(ws: WebSocket, code: number) {
    try { ws.close(code, 'closing') } catch { /* already closed */ }
  }

  webSocketError() {
    // No-op: the client's reconnect loop handles recovery.
  }
}

/** Fire-and-forget: tell everyone subscribed to this dealer's room to refetch. */
export function notifyDealer(env: Env, ctx: ExecutionContext, dealerId: number, kind: string) {
  const stub = env.QUEUE_ROOM.get(env.QUEUE_ROOM.idFromName(`d:${dealerId}`))
  ctx.waitUntil(stub.fetch('https://do/notify', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ kind }),
  }).catch(() => { /* best-effort; REST polling still backs this up */ }))
}
