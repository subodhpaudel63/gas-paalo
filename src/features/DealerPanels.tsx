import { useState } from 'react'
import type { DealerQueue, Status } from '../../shared/types'
import { ApiForm } from '../components/ApiForm'
import { api } from '../lib/api'
import { useLang } from '../lib/i18n'

export function Queue({ rows }: { rows: DealerQueue['rows'] }) {
  const { t, status, date } = useLang()
  const [filter, setFilter] = useState<Status | ''>('')
  const [search, setSearch] = useState('')
  const q = search.trim().toLowerCase()
  const shown = rows.filter(r => (!filter || r.status === filter) && (r.name.toLowerCase().includes(q) || r.phone.includes(q)))
  return <section>
    <h2>{t('Queue', 'पालो')}</h2>
    <label className="field">{t('Search name or phone', 'नाम वा फोन खोज्नुहोस्')}
      <span className="input-box"><input type="search" value={search} onChange={e => setSearch(e.target.value)} /></span></label>
    <label className="field">{t('Status', 'अवस्था')}
      <span className="input-box select-box"><select value={filter} onChange={e => setFilter(e.target.value as Status | '')}>
        <option value="">{t('All', 'सबै')}</option>
        {(['WAITING', 'OFFERED', 'COLLECTED', 'EXPIRED', 'CANCELLED'] as const).map(s => <option key={s} value={s}>{status(s)}</option>)}
      </select></span></label>
    {!shown.length ? <p>{t('No requests found.', 'कुनै अनुरोध भेटिएन।')}</p> :
      <div className="table-shell"><table className="board-table">
        <thead><tr><th>{t('Household', 'घरपरिवार')}</th><th>{t('Joined', 'दर्ता')}</th><th>{t('Status', 'अवस्था')}</th></tr></thead>
        <tbody>{shown.map(r => <tr key={r.id}><th scope="row"><strong>#{r.id} {r.name}</strong><small>{r.phone}</small></th><td>{date(r.createdAt)}</td><td>{status(r.status)}</td></tr>)}</tbody>
      </table></div>}
  </section>
}

export function History({ data, reload }: { data: DealerQueue; reload: () => Promise<unknown> }) {
  const { t, date, problem } = useLang()
  const [failed, setFailed] = useState('')
  const [kind, setKind] = useState('')
  const kinds = { joined: t('Registration', 'दर्ता'), near: t('Turn is close', 'पालो नजिक'), offered: t('Gas ready and code', 'ग्यास तयार र कोड'),
    reminder: t('Reminder', 'सम्झना'), expired: t('Expired', 'म्याद सकिएको'), collected: t('Collected', 'लिइएको') }
  const messages = data.messages.filter(m => !kind || m.kind === kind)
  const state = (m: DealerQueue['messages'][number]) => m.sentAt ? t('Sent', 'पठाइयो') : m.stale ? t('Not needed', 'आवश्यक छैन') : !data.smsEnabled ? t('Simulated only', 'नक्कली मात्र')
    : m.attempts >= 3 ? t('Failed', 'असफल') : t('Pending', 'पठाउन बाँकी')
  return <>
    <section><h2>{t('Stock history', 'स्टक विवरण')}</h2>
      {!data.stock.length ? <p>{t('No stock yet.', 'अहिलेसम्म स्टक छैन।')}</p> :
        <ul>{data.stock.map(s => <li key={s.id}>{date(s.createdAt)}: +{s.quantity}</li>)}</ul>}
    </section>
    <section><h2>{data.demo ? t('Simulated SMS inbox (demo)', 'नक्कली SMS इनबक्स (डेमो)') : t('Notifications', 'सूचनाहरू')}</h2>
      {failed && <p className="error-text" role="alert">{problem(failed)}</p>}
      <label className="field">{t('Message type', 'सन्देशको प्रकार')}
        <span className="input-box select-box"><select value={kind} onChange={e => setKind(e.target.value)}>
          <option value="">{t('All', 'सबै')}</option>
          {Object.entries(kinds).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select></span></label>
      {!messages.length ? <p>{t('No messages yet.', 'अहिलेसम्म सन्देश छैन।')}</p> :
        <ul>{messages.map(m => <li key={m.id}>
          <strong>{kinds[m.kind]} · {m.name}</strong>
          <p>{m.body}</p>
          <small>#{m.requestId} · {date(m.createdAt)} · {state(m)}{!m.sentAt && m.error ? ` · ${m.error}` : ''}</small>
          {data.smsEnabled && !m.sentAt && !m.stale && m.attempts >= 3 && <button className="text-link" onClick={async () => {
            setFailed('')
            await api('/dealer/retry', { id: m.id }).catch((e: Error) => setFailed(e.message))
            await reload()
          }}>{t('Retry', 'फेरि पठाउनुहोस्')}</button>}
        </li>)}</ul>}
    </section>
    <section><h2>{t('Account', 'खाता')}</h2>
      <p>{data.dealer.name}, {data.dealer.area} · {data.phone}</p>
      <ApiForm fields={[{ name: 'current', label: t('Current password', 'हालको पासवर्ड'), type: 'password' }, { name: 'next', label: t('New password', 'नयाँ पासवर्ड'), type: 'password' }]}
        submit={t('Change password', 'पासवर्ड बदल्नुहोस्')} onSubmit={async v => { await api('/dealer/password', v); alert(t('Password changed.', 'पासवर्ड बदलियो।')) }} />
    </section>
  </>
}
