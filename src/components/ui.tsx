import { useId, useRef, useState, type ReactNode } from 'react'
import { Ban, CircleAlert, CircleCheck, Clock, Hourglass, Inbox, PackageCheck, type LucideIcon } from 'lucide-react'
import type { Status } from '../../shared/types'
import { useLang } from '../lib/i18n'

/** Initials in a soft coloured tile. The colour comes from the name, so a person always keeps the same one. */
export function Avatar({ name, size }: { name: string; size?: 'big' }) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const initials = ((words[0]?.[0] ?? '') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase()
  const tone = [...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 4
  return <span className={`avatar tone-${tone} ${size ?? ''}`} aria-hidden="true">{initials}</span>
}

export type Tone = 'wait' | 'ready' | 'done' | 'muted' | 'bad'

/** A small coloured label. The words always carry the meaning, so colour is never the only signal. */
export function Badge({ tone, icon: Icon, children }: { tone: Tone; icon?: LucideIcon; children: ReactNode }) {
  return <span className={`badge ${tone}`}>{Icon && <Icon size={14} aria-hidden="true" />}{children}</span>
}

const looks: Record<Status, [Tone, LucideIcon]> = {
  WAITING: ['wait', Clock], OFFERED: ['ready', PackageCheck], COLLECTED: ['done', CircleCheck], EXPIRED: ['muted', Hourglass], CANCELLED: ['muted', Ban],
}
export function StatusBadge({ status }: { status: Status }) {
  const { status: label } = useLang()
  const [tone, icon] = looks[status]
  return <Badge tone={tone} icon={icon}>{label(status)}</Badge>
}

/** Puts a single-column screen (a form) in the middle of the page. */
export function Center({ children }: { children: ReactNode }) {
  return <div className="center-page">{children}</div>
}

export function PageHeader({ title, lead, children }: { title: string; lead?: string; children?: ReactNode }) {
  return <header className="page-heading">
    <div><h1>{title}</h1>{lead && <p className="lead">{lead}</p>}</div>
    {children}
  </header>
}

/** Number tiles. Values are formatted for the chosen language. */
export function StatGrid({ items }: { items: { label: string; value: number; tone?: 'good' | 'alert' }[] }) {
  const { num } = useLang()
  return <dl className="stat-grid">{items.map(i => <div key={i.label} className={`stat ${i.tone ?? ''}`}><dt>{i.label}</dt><dd>{num(i.value)}</dd></div>)}</dl>
}

export function Loading() {
  const { t } = useLang()
  return <p className="loading" role="status"><span className="spinner" aria-hidden="true" />{t('Loading…', 'लोड हुँदैछ…')}</p>
}

export function EmptyState({ icon: Icon = Inbox, children }: { icon?: LucideIcon; children: ReactNode }) {
  return <div className="empty-state"><Icon size={28} aria-hidden="true" /><p>{children}</p></div>
}

export function ErrorNote({ code, retry }: { code: string; retry?: () => unknown }) {
  const { t, problem } = useLang()
  return <div className="error-note" role="alert">
    <span>{problem(code)}</span>
    {retry && <button type="button" className="text-link" onClick={() => void retry()}>{t('Try again', 'फेरि प्रयास गर्नुहोस्')}</button>}
  </div>
}

/** Asks "are you sure?" in a centred popup. */
export function ConfirmButton({ label, title, question, onConfirm, dismiss, good, className = 'button secondary small' }: { label: string; title?: string; question?: string; dismiss?: string; good?: boolean; onConfirm: () => Promise<unknown> | unknown; className?: string }) {
  const { t } = useLang()
  const box = useRef<HTMLDialogElement>(null)
  const id = useId()
  const [busy, setBusy] = useState(false)
  const Icon = good ? CircleCheck : CircleAlert
  const close = () => { if (!busy) box.current?.close() }
  return <>
    <button type="button" className={className} onClick={() => box.current?.showModal()}>{label}</button>
    <dialog ref={box} className={`confirm-dialog ${good ? 'good' : ''}`} aria-labelledby={id} onCancel={e => { if (busy) e.preventDefault() }} onClick={e => { if (e.target === e.currentTarget) close() }}>
      <div>
        <span className="confirm-icon"><Icon size={30} aria-hidden="true" /></span>
        <h2 id={id}>{title ?? `${label}?`}</h2>
        {question && <p>{question}</p>}
        <div className="confirm-actions">
          <button type="button" className="button dismiss" disabled={busy} onClick={close}>{dismiss ?? t('Cancel', 'रद्द')}</button>
          <button type="button" className="button confirm" disabled={busy} onClick={async () => {
            setBusy(true)
            try { await onConfirm() } finally { setBusy(false); box.current?.close() }
          }}>{busy ? t('Please wait…', 'कृपया पर्खनुहोस्…') : label}</button>
        </div>
      </div>
    </dialog>
  </>
}
