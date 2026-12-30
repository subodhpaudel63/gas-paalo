import { useCallback, useEffect, useState } from 'react'
import { useLiveSignal } from './ws'

export async function api<T = unknown>(path: string, data?: object): Promise<T> {
  // A failed fetch means the phone is offline or the server is unreachable.
  const res = await fetch(`/api${path}`, data && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }).catch(() => { throw new Error('network') })
  const json = await res.json().catch(() => ({ error: 'server' }))
  if (!res.ok) {
    const { error, until } = json as { error: string; until?: number }
    throw new Error(until ? `${error}:${until}` : error)
  }
  return json as T
}

/**
 * Loads a resource and refreshes it every 10 seconds while the page is visible.
 * Pass `live`, a /ws/... path, to also refetch the instant the server reports a
 * change (new queue position, pickup offer, collection, dealer-side update, etc).
 * The 10s poll and visibility refresh stay on regardless, as a fallback in case
 * the socket is blocked or still reconnecting.
 */
export function useResource<T>(path: string, live?: string) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const [updatedAt, setUpdatedAt] = useState(0)
  const reload = useCallback(() => api<T>(path).then(d => { setData(d); setError(''); setUpdatedAt(Date.now()) }, (e: Error) => setError(e.message)), [path])
  useEffect(() => {
    void reload()
    const refresh = () => { if (!document.hidden) void reload() }
    const timer = setInterval(refresh, 10_000)
    document.addEventListener('visibilitychange', refresh)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh) }
  }, [reload])
  useLiveSignal(live, reload)
  return { data, error, reload, updatedAt, loading: !data && !error }
}
