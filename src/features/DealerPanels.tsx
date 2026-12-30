import { useState } from 'react'
import { Search } from 'lucide-react'
import type { DealerQueue, Status } from '../../shared/types'
import { ApiForm } from '../components/ApiForm'
import { Badge, EmptyState, StatusBadge, type Tone } from '../components/ui'
import { api } from '../lib/api'
import { useLang } from '../lib/i18n'

export function Queue({ rows }: { rows: DealerQueue['rows'] }) {
  const { t, status, date, num } = useLang()
  const [filter, setFilter] = useState<Status | ''>('')
  const [search, setSearch] = useState('')
  const q = search.trim().toLowerCase()
  const shown = rows.filter(r => (!filter || r.status === filter) && (r.name.toLowerCase().includes(q) || r.phone.includes(q)))
  return <section>
    <h2>{t('Queue', 'पालो')}</h2>
    <div className="filters">
      <label className="field"><span className="field-label">{t('Search name or phone', 'नाम वा फोन खोज्नुहोस्')}</span>
        <span className="input-box search-box"><Search size={18} className="input-icon" aria-hidden="true" /><input type="search" value={search} onChange={e => setSearch(e.target.value)} /></span></label>
      <label className="field"><span className="field-label">{t('Status', 'अवस्था')}</span>
        <span className="input-box select-box"><select value={filter} onChange={e => setFilter(e.target.value as Status | '')}>
          <option value="">{t('All', 'सबै')}</option>
          {(['WAITING', 'OFFERED', 'COLLECTED', 'EXPIRED', 'CANCELLED'] as const).map(s => <option key={s} value={s}>{status(s)}</option>)}
        </select></span></label>
    </div>
    {!shown.length ? <EmptyState>{t('No requests found.', 'कुनै अनुरोध भेटिएन।')}</EmptyState> :
      <div className="table-shell"><table className="data-table stack-table">
        <thead><tr><th scope="col">{t('Household', 'घरपरिवार')}</th><th scope="col">{t('Joined', 'दर्ता')}</th><th scope="col">{t('Status', 'अवस्था')}</th></tr></thead>
        <tbody>{shown.map(r => <tr key={r.id}>
          <th scope="row" className="cell-main"><strong>#{num(r.id)} {r.name}</strong><small>{r.phone}</small></th>
          <td data-label={t('Joined', 'दर्ता')}>{date(r.createdAt)}</td>
          <td data-label={t('Status', 'अवस्था')}><StatusBadge status={r.status} /></td>
        </tr>)}</tbody>
      </table></div>}
  </section>
}

export function History({ part, data, reload }: { part: 'stock' | 'messages' | 'account'; data: DealerQueue; reload: () => Promise<unknown> }) {
  const { t, date, num, problem } = useLang()
  const [failed, setFailed] = useState('')
  const [kind, setKind] = useState('')
  const [changed, setChanged] = useState(false)
  const kinds = { joined: t('Registration', 'दर्ता'), near: t('Turn is close', 'पालो नजिक'), offered: t('Gas ready and code', 'ग्यास तयार र कोड'),
    reminder: t('Reminder', 'सम्झना'), expired: t('Expired', 'म्याद सकिएको'), collected: t('Collected', 'लिइएको') }
  const messages = data.messages.filter(m => !kind || m.kind === kind)
  const state = (m: DealerQueue['messages'][number]): [Tone, string] => m.sentAt ? ['done', t('Sent', 'पठाइयो')] : m.stale ? ['muted', t('Not needed', 'आवश्यक छैन')] : !data.smsEnabled ? ['muted', t('Simulated only', 'नक्कली मात्र')]
    : m.attempts >= 3 ? ['bad', t('Failed', 'असफल')] : ['wait', t('Pending', 'पठाउन बाँकी')]
  return <>
    {part === 'stock' && <section><h2>{t('Stock history', 'स्टक विवरण')}</h2>
      {!data.stock.length ? <EmptyState>{t('No stock yet.', 'अहिलेसम्म स्टक छैन।')}</EmptyState> :
        <div className="table-shell"><table className="data-table">
          <thead><tr><th scope="col">{t('Date', 'मिति')}</th><th scope="col" className="num">{t('Cylinders', 'सिलिन्डर')}</th></tr></thead>
          <tbody>{data.stock.map(s => <tr key={s.id}><th scope="row">{date(s.createdAt)}</th><td className="num">+{num(s.quantity)}</td></tr>)}</tbody>
        </table></div>}
    </section>}
    {part === 'messages' && <section><h2>{data.demo ? t('Simulated SMS inbox (demo)', 'नक्कली SMS इनबक्स (डेमो)') : t('Notifications', 'सूचनाहरू')}</h2>
      {failed && <p className="error-text" role="alert">{problem(failed)}</p>}
      <div className="filters"><label className="field"><span className="field-label">{t('Message type', 'सन्देशको प्रकार')}</span>
        <span className="input-box select-box"><select value={kind} onChange={e => setKind(e.target.value)}>
          <option value="">{t('All', 'सबै')}</option>
          {Object.entries(kinds).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select></span></label></div>
      {!messages.length ? <EmptyState>{t('No messages yet.', 'अहिलेसम्म सन्देश छैन।')}</EmptyState> :
        <ul className="sms-list">{messages.map(m => { const [tone, label] = state(m); return <li key={m.id} className="message">
          <div className="sms-to"><strong>{kinds[m.kind]}</strong><span>{m.name} · #{num(m.requestId)}</span><Badge tone={tone}>{label}</Badge></div>
          <time dateTime={new Date(m.createdAt).toISOString()}>{date(m.createdAt)}</time>
          <p className="message-body">{m.body}</p>
          {!m.sentAt && m.error && <p className="error-text">{m.error}</p>}
          {data.smsEnabled && !m.sentAt && !m.stale && m.attempts >= 3 && <button type="button" className="button secondary small" onClick={async () => {
            setFailed('')
            await api('/dealer/retry', { id: m.id }).catch((e: Error) => setFailed(e.message))
            await reload()
          }}>{t('Retry', 'फेरि पठाउनुहोस्')}</button>}
        </li> })}</ul>}
    </section>}
    {part === 'account' && <section><h2>{t('Account', 'खाता')}</h2>
      <p className="muted">{data.dealer.name}, {data.dealer.area} · {data.phone}</p>
      {changed && <p className="notice success" role="status">{t('Password changed.', 'पासवर्ड बदलियो।')}</p>}
      <ApiForm fields={[{ name: 'current', label: t('Current password', 'हालको पासवर्ड'), type: 'password', autoComplete: 'current-password' },
        { name: 'next', label: t('New password', 'नयाँ पासवर्ड'), type: 'password', autoComplete: 'new-password', hint: t('At least 8 characters.', 'कम्तीमा ८ अक्षर।') }]}
        submit={t('Change password', 'पासवर्ड बदल्नुहोस्')} onSubmit={async v => { await api('/dealer/password', v); setChanged(true) }} />
    </section>}
  </>
}
