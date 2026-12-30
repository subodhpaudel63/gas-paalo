import { useState } from 'react'
import type { DealerQueue, Status } from '../../shared/types'
import { ApiForm } from '../components/ApiForm'
import { IconBellRinging, IconCircleCheck, IconClockHour4, IconHourglassEmpty, IconPackage, IconUserPlus, type Icon } from '@tabler/icons-react'
import { Avatar, Badge, EmptyState, PageHeader, StatGrid, StatusBadge, type Tone } from '../components/ui'
import { api } from '../lib/api'
import { useLang } from '../lib/i18n'
import { useToast } from '../lib/toast'

export function Queue({ rows }: { rows: DealerQueue['rows'] }) {
  const { t, status, when, date, num } = useLang()
  const [filter, setFilter] = useState<Status | ''>('')
  const [search, setSearch] = useState('')
  const q = search.trim().toLowerCase()
  const shown = rows.filter(r => (!filter || r.status === filter) && (r.name.toLowerCase().includes(q) || r.phone.includes(q)))
  return <section className="panel" aria-label={t('Queue', 'पालो')}>
    <div className="panel-head">
      <div className="tabs" role="group" aria-label={t('Status', 'अवस्था')}>
        {(['', 'WAITING', 'OFFERED', 'COLLECTED', 'EXPIRED', 'CANCELLED'] as const).map(s => <button type="button" key={s} aria-pressed={filter === s} onClick={() => setFilter(s)}>
          {s ? status(s) : t('All', 'सबै')} {num(s ? rows.filter(r => r.status === s).length : rows.length)}</button>)}
      </div>
      <input type="search" className="panel-search" aria-label={t('Search name or phone', 'नाम वा फोन खोज्नुहोस्')} placeholder={t('Search name or phone', 'नाम वा फोन खोज्नुहोस्')} value={search} onChange={e => setSearch(e.target.value)} />
    </div>
    {!shown.length ? <EmptyState>{t('No requests found.', 'कुनै अनुरोध भेटिएन।')}</EmptyState> :
      <div className="panel-scroll"><table className="panel-table">
        <thead><tr><th scope="col">{t('Household', 'घरपरिवार')}</th><th scope="col">{t('Joined', 'दर्ता')}</th><th scope="col">{t('Status', 'अवस्था')}</th></tr></thead>
        <tbody>{shown.map(r => <tr key={r.id}>
          <th scope="row"><div className="person"><Avatar name={r.name} /><span><strong>{r.name}</strong><small>#{num(r.id)} · {r.phone}</small></span></div></th>
          <td data-label={t('Joined', 'दर्ता')}><time dateTime={new Date(r.createdAt).toISOString()} title={date(r.createdAt)}>{when(r.createdAt)}</time></td>
          <td data-label={t('Status', 'अवस्था')}><StatusBadge status={r.status} /></td>
        </tr>)}</tbody>
      </table></div>}
  </section>
}

export function History({ part, data, reload }: { part: 'stock' | 'messages' | 'account'; data: DealerQueue; reload: () => Promise<unknown> }) {
  const { t, date, num, problem } = useLang()
  const toast = useToast()
  const [kind, setKind] = useState('')
  const kinds = { joined: t('Registration', 'दर्ता'), near: t('Turn is close', 'पालो नजिक'), offered: t('Gas ready and code', 'ग्यास तयार र कोड'),
    reminder: t('Reminder', 'सम्झना'), expired: t('Expired', 'म्याद सकिएको'), collected: t('Collected', 'लिइएको') }
  const messages = data.messages.filter(m => !kind || m.kind === kind)
  const state = (m: DealerQueue['messages'][number]): [Tone, string, 'sent' | 'skipped' | 'simulated' | 'failed' | 'pending'] => m.sentAt ? ['done', t('Sent', 'पठाइयो'), 'sent'] : m.stale ? ['muted', t('Not needed', 'आवश्यक छैन'), 'skipped'] : !data.smsEnabled ? ['muted', t('Simulated only', 'नक्कली मात्र'), 'simulated']
    : m.attempts >= 3 ? ['bad', t('Failed', 'असफल'), 'failed'] : ['wait', t('Pending', 'पठाउन बाँकी'), 'pending']
  const glyphs: Record<DealerQueue['messages'][number]['kind'], [Icon, Tone]> = { joined: [IconUserPlus, 'ready'], near: [IconBellRinging, 'wait'], offered: [IconPackage, 'done'],
    reminder: [IconClockHour4, 'wait'], expired: [IconHourglassEmpty, 'bad'], collected: [IconCircleCheck, 'done'] }
  const count = (key: string) => data.messages.filter(m => state(m)[2] === key).length
  return <>
    {part === 'stock' && <section className="panel"><div className="panel-head"><h2>{t('Stock history', 'स्टक विवरण')}</h2></div>
      {!data.stock.length ? <EmptyState>{t('No stock yet.', 'अहिलेसम्म स्टक छैन।')}</EmptyState> :
        <div className="panel-scroll"><table className="data-table">
          <thead><tr><th scope="col">{t('Date', 'मिति')}</th><th scope="col" className="num">{t('Cylinders', 'सिलिन्डर')}</th></tr></thead>
          <tbody>{data.stock.map(s => <tr key={s.id}><th scope="row">{date(s.createdAt)}</th><td className="num">+{num(s.quantity)}</td></tr>)}</tbody>
        </table></div>}
    </section>}
    {part === 'messages' && <>
      <PageHeader title={t('Messages', 'सन्देश')} lead={t('Every SMS sent for your queue.', 'तपाईंको पालोका लागि पठाइएका सबै SMS।')}>
        {data.demo && <span className="badge muted">{t('Simulated SMS inbox (demo)', 'नक्कली SMS इनबक्स (डेमो)')}</span>}
      </PageHeader>
      <StatGrid items={[{ label: t('Sent', 'पठाइयो'), value: count('sent'), tone: 'good' }, { label: t('Pending', 'पठाउन बाँकी'), value: count('pending') },
        { label: t('Failed', 'असफल'), value: count('failed'), tone: count('failed') ? 'alert' : undefined }, { label: t('Simulated only', 'नक्कली मात्र'), value: count('simulated') }]} />
      <section className="panel"><div className="panel-head"><h2>{t('Notification history', 'सूचना इतिहास')}</h2>
        <label className="filter-inline"><span className="muted">{t('Message type', 'सन्देशको प्रकार')}</span>
          <span className="input-box select-box compact"><select value={kind} onChange={e => setKind(e.target.value)}>
            <option value="">{t('All', 'सबै')}</option>
            {Object.entries(kinds).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select></span></label></div>
        {!messages.length ? <EmptyState>{t('No messages yet.', 'अहिलेसम्म सन्देश छैन।')}</EmptyState> :
          <ul className="sms-list">{messages.map(m => { const [tone, label] = state(m); const [Glyph, kindTone] = glyphs[m.kind]; return <li key={m.id} className="message">
            <span className={`timeline-dot kind ${kindTone}`}><Glyph size={20} aria-hidden="true" /></span>
            <div className="message-main">
              <div className="message-top">
                <div className="sms-to"><strong>{kinds[m.kind]}</strong><span>{m.name} · #{num(m.requestId)}</span></div>
                <div className="message-meta"><time dateTime={new Date(m.createdAt).toISOString()}>{date(m.createdAt)}</time><Badge tone={tone}>{label}</Badge></div>
              </div>
              <p className="message-body">{m.body}</p>
              {!m.sentAt && m.error && <p className="error-text">{m.error}</p>}
              {data.smsEnabled && !m.sentAt && !m.stale && m.attempts >= 3 && <button type="button" className="button secondary small" onClick={async () => {
                await api('/dealer/retry', { id: m.id }).then(() => toast(t('Message will be sent again.', 'सन्देश फेरि पठाइनेछ।')), (e: Error) => toast(problem(e.message), 'error'))
                await reload()
              }}>{t('Retry', 'फेरि पठाउनुहोस्')}</button>}
            </div>
          </li> })}</ul>}
      </section>
    </>}
    {part === 'account' && <section className="card"><h2>{t('Change password', 'पासवर्ड बदल्नुहोस्')}</h2>
      <ApiForm className="form-stack" fields={[{ name: 'current', label: t('Current password', 'हालको पासवर्ड'), type: 'password', autoComplete: 'current-password' },
        { name: 'next', label: t('New password', 'नयाँ पासवर्ड'), type: 'password', autoComplete: 'new-password', hint: t('8 or more characters.', 'कम्तीमा ८ अक्षर।') }]}
        submit={t('Change password', 'पासवर्ड बदल्नुहोस्')} onSubmit={async v => { await api('/dealer/password', v); toast(t('Password changed.', 'पासवर्ड बदलियो।')) }} />
    </section>}
  </>
}
