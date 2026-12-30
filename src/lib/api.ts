import { useCallback, useEffect, useState } from 'react'

export async function api<T = unknown>(path: string, data?: object): Promise<T> {
  // A failed fetch means the phone is offline or the server is unreachable.
  const res = await fetch(`/api${path}`, data && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }).catch(() => { throw new Error('network') })
  const json = await res.json().catch(() => ({ error: 'server' }))
  if (!res.ok) throw new Error((json as { error: string }).error)
  return json as T
}

/** Loads a resource and refreshes it every 10 seconds while the page is visible. */
export function useResource<T>(path: string) {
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
  return { data, error, reload, updatedAt, loading: !data && !error }
}
