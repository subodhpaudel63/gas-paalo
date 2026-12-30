import { useState, type ReactNode } from 'react'
import { useLang } from '../lib/i18n'

export interface Field { name: string; label: string; type?: string }
interface Props { fields: Field[]; submit: string; onSubmit: (values: Record<string, string>) => Promise<unknown>; children?: ReactNode }

/** Shared form: labelled inputs, one request at a time, translated errors. */
export function ApiForm({ fields, submit, onSubmit, children }: Props) {
  const { problem } = useLang()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return <form className="form-stack narrow" onSubmit={async event => {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    setBusy(true); setError('')
    try {
      // Returning false keeps the typed values, for two-step forms.
      if (await onSubmit(Object.fromEntries(new FormData(form)) as Record<string, string>) !== false) form.reset()
    } catch (e) { setError((e as Error).message) }
    setBusy(false)
  }}>
    {children}
    {fields.map(f => <label className="field" key={f.name}>{f.label}
      <span className="input-box"><input name={f.name} type={f.type ?? 'text'} required /></span>
    </label>)}
    {error && <p className="error-text" role="alert">{problem(error)}</p>}
    <button className="button primary wide" disabled={busy}>{submit}</button>
  </form>
}
