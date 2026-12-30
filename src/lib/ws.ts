import { useEffect, useRef } from 'react'

/**
 * Opens a WebSocket at `path` (relative to the API origin) and calls `onChange`
 * - every time the server sends a "changed" notice, and
 * - right after every (re)connect, so a client that was offline or whose
 *   socket dropped still ends up refetching the real state from the API
 *   instead of trusting anything carried over the wire.
 *
 * Reconnects automatically with capped exponential backoff + jitter. The
 * caller's `onChange` is the *only* side effect; the socket never carries
 * queue data, pickup codes, or any state of its own.
 */
export function useLiveSignal(path: string | undefined, onChange: () => void) {
  const onChangeRef = useRef(onChange)
  useEffect(() => { onChangeRef.current = onChange })

  useEffect(() => {
    if (!path) return
    let closedByEffect = false
    let socket: WebSocket | undefined
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let attempt = 0

    const url = `${location.origin.replace(/^http/, 'ws')}/api${path}`

    const connect = () => {
      if (closedByEffect) return
      socket = new WebSocket(url)
      socket.onopen = () => {
        attempt = 0
        // We may have missed events while disconnected: fetch the real state now.
        onChangeRef.current()
      }
      socket.onmessage = event => {
        if (event.data === 'pong') return
        try {
          const msg = JSON.parse(event.data as string) as { type?: string }
          if (msg.type === 'changed') onChangeRef.current()
        } catch { /* ignore anything that isn't our tiny JSON protocol */ }
      }
      socket.onclose = () => {
        if (closedByEffect) return
        const delay = Math.min(15_000, 1000 * 2 ** attempt) + Math.random() * 300
        attempt += 1
        retryTimer = setTimeout(connect, delay)
      }
      socket.onerror = () => socket?.close()
    }
    connect()

    // Keep the DO's hibernating connection alive through idle proxies.
    const keepalive = setInterval(() => { if (socket?.readyState === WebSocket.OPEN) socket.send('ping') }, 30_000)

    return () => {
      closedByEffect = true
      clearInterval(keepalive)
      if (retryTimer) clearTimeout(retryTimer)
      socket?.close()
    }
  }, [path])
}
