import { useCallback, useEffect, useState } from 'react'

export async function api<T = unknown>(path: string, data?: object): Promise<T> {
  const res = await fetch(`/api${path}`, data && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) })
  const json = await res.json().catch(() => ({ error: 'server' }))
  if (!res.ok) throw new Error((json as { error: string }).error)
  return json as T
}

/** Loads a resource and refreshes it every 10 seconds. */
export function useResource<T>(path: string) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const reload = useCallback(() => api<T>(path).then(d => { setData(d); setError('') }, (e: Error) => setError(e.message)), [path])
  useEffect(() => {
    void reload()
    const timer = setInterval(reload, 10_000)
    return () => clearInterval(timer)
  }, [reload])
  return { data, error, reload }
}
