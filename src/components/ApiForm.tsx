import { useId, useState, type HTMLAttributes, type ReactNode } from 'react'
import { isPersonName, isPhone, isShopName, normalizePhone } from '../../shared/types'
import { useLang } from '../lib/i18n'
import { play } from '../lib/sound'
import { useToast } from '../lib/toast'
import { CodeInput } from './CodeInput'

export interface Field {
  name: string; label: string; type?: string; hint?: string; check?: 'person' | 'shop'
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode']; autoComplete?: string; maxLength?: number; min?: number; max?: number
}
interface Props { fields: Field[]; submit: string; onSubmit: (values: Record<string, string>) => Promise<unknown>; children?: ReactNode; className?: string }

/** Shared form: labelled inputs, one request at a time, translated errors. */
export function ApiForm({ fields, submit, onSubmit, children, className = 'form-stack narrow' }: Props) {
  const { t, problem } = useLang()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [inPopup, setInPopup] = useState(false)
  const errorId = useId()
  const toast = useToast()
  const inline = inPopup && error
  /** A toast would sit behind a popup's backdrop, so inside one the message stays under the fields. */
  const report = (code: string, form: HTMLFormElement) => {
    const popup = !!form.closest('dialog')
    setError(code); setInPopup(popup)
    if (popup) play('error'); else toast(problem(code), 'error')
  }
  return <form noValidate className={className} onSubmit={async event => {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form)) as Record<string, string>
    // A mistyped number is caught here, before a request is sent.
    if (fields.some(f => !(values[f.name] ?? '').trim())) return report('required', form)
    if (fields.some(f => f.check === 'person' && !isPersonName(values[f.name]))) return report('name', form)
    if (fields.some(f => f.check === 'shop' && !isShopName(values[f.name]))) return report('shopName', form)
    if (fields.some(f => f.type === 'tel' && !isPhone(normalizePhone(values[f.name] ?? '')))) return report('phone', form)
    setBusy(true); setError('')
    try {
      // Returning false keeps the typed values, for two-step forms.
      if (await onSubmit(values) !== false) form.reset()
    } catch (e) { report((e as Error).message, form) }
    setBusy(false)
  }}>
    {children}
    {fields.map(f => <label className="field" key={f.name}><span className="field-label">{f.label}</span>
      {f.type === 'code'
        ? <CodeInput name={f.name} required aria-invalid={error ? true : undefined} aria-describedby={inline ? errorId : undefined} />
        : <span className="input-box"><input name={f.name} type={f.type ?? 'text'} required inputMode={f.inputMode} autoComplete={f.autoComplete}
          maxLength={f.maxLength} min={f.min} max={f.max} aria-invalid={error ? true : undefined} aria-describedby={inline ? errorId : undefined} /></span>}
      {f.hint && <small className="form-hint">{f.hint}</small>}
    </label>)}
    {inline && <p className="error-text" id={errorId} role="alert">{problem(error)}</p>}
    <button className="button primary wide" disabled={busy}>{busy ? t('Please wait…', 'कृपया पर्खनुहोस्…') : submit}</button>
  </form>
}
