export class HttpError extends Error {
  status: number
  data?: object
  constructor(status: number, code: string, data?: object) { super(code); this.status = status; this.data = data }
}
export const fail = (status: number, code: string, data?: object): never => { throw new HttpError(status, code, data) }

export async function body(req: Request): Promise<Record<string, unknown>> {
  // Requiring JSON also blocks cross-site form posts.
  if (!req.headers.get('content-type')?.startsWith('application/json')) fail(415, 'invalid')
  const value = await req.json().catch(() => null)
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : fail(400, 'invalid')
}
export function text(value: unknown, code: string, min = 2, max = 100) {
  const s = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : ''
  return s.length >= min && s.length <= max ? s : fail(400, code)
}
