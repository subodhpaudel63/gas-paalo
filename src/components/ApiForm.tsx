import { useId, useState, type HTMLAttributes, type ReactNode } from 'react'
import { useLang } from '../lib/i18n'

export interface Field {
  name: string; label: string; type?: string; hint?: string
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode']; autoComplete?: string; maxLength?: number; min?: number; max?: number
}
interface Props { fields: Field[]; submit: string; onSubmit: (values: Record<string, string>) => Promise<unknown>; children?: ReactNode; className?: string }

/** Shared form: labelled inputs, one request at a time, translated errors. */
export function ApiForm({ fields, submit, onSubmit, children, className = 'form-stack narrow' }: Props) {
  const { t, problem } = useLang()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const errorId = useId()
  return <form className={className} onSubmit={async event => {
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
    {fields.map(f => <label className="field" key={f.name}><span className="field-label">{f.label}</span>
      <span className="input-box"><input name={f.name} type={f.type ?? 'text'} required inputMode={f.inputMode} autoComplete={f.autoComplete}
        maxLength={f.maxLength} min={f.min} max={f.max} aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined} /></span>
      {f.hint && <small className="form-hint">{f.hint}</small>}
    </label>)}
    {error && <p className="error-text" id={errorId} role="alert">{problem(error)}</p>}
    <button className="button primary wide" disabled={busy}>{busy ? t('Please wait…', 'कृपया पर्खनुहोस्…') : submit}</button>
  </form>
}
