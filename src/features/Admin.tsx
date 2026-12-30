import { useState } from 'react'
import { ApiForm } from '../components/ApiForm'
import { useLang } from '../lib/i18n'

interface Data {
  dealers: { id: number; name: string; area: string; phone: string; status: string; createdAt: number; received: number; waiting: number; collected: number }[]
  totals: { households: number; requests: number }
  complaints: { id: number; body: string; status: string; createdAt: number; requestId: number; dealerName: string }[]
  audit: { id: number; action: string; createdAt: number; dealerName: string }[]
}

export function Admin() {
  const { t, date, problem } = useLang()
  // Held in memory only, so a reload signs the admin out.
  const [token, setToken] = useState('')
  const [data, setData] = useState<Data>()
  const [error, setError] = useState('')
  const call = async (key: string, path: string, body?: object) => {
    const res = await fetch(`/api/admin/${path}`, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' } })
    const json = await res.json()
    if (!res.ok) throw new Error(json.error)
    return json
  }
  const load = async (key: string) => setData(await call(key, 'overview') as Data)
  const act = async (id: number, action: string) => {
    setError('')
    try { await call(token, 'action', { id, action }); await load(token) } catch (e) { setError((e as Error).message) }
  }
  if (!data) return <>
    <h1>{t('Admin', 'एडमिन')}</h1>
    <ApiForm fields={[{ name: 'key', label: t('Admin token', 'एडमिन टोकन'), type: 'password' }]} submit={t('Open dashboard', 'ड्यासबोर्ड खोल्नुहोस्')}
      onSubmit={async v => { await load(v.key); setToken(v.key) }} />
  </>
  const count = (s: string) => data.dealers.filter(d => d.status === s).length
  const stats = [[t('Dealers', 'विक्रेता'), data.dealers.length], [t('Approved', 'स्वीकृत'), count('APPROVED')], [t('Pending', 'पर्खाइमा'), count('PENDING')],
    [t('Suspended', 'निलम्बित'), count('SUSPENDED')], [t('Households', 'घरपरिवार'), data.totals.households], [t('Requests', 'अनुरोध'), data.totals.requests]]
  const button = (id: number, action: string, label: string) => <button className="quiet-button" onClick={() => { if (confirm(`${label}?`)) void act(id, action) }}>{label}</button>
  return <>
    <div className="page-heading"><h1>{t('Admin', 'एडमिन')}</h1>
      <button className="quiet-button" onClick={() => { setData(undefined); setToken('') }}>{t('Log out', 'लगआउट')}</button></div>
    {error && <p className="error-text" role="alert">{problem(error)}</p>}
    <section className="stats-strip"><dl className="stats-list" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(7rem, 1fr))' }}>{stats.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl></section>
    <section><h2>{t('Dealers', 'विक्रेता')}</h2><div className="table-shell"><table className="board-table"><tbody>{data.dealers.map(d => <tr key={d.id}>
      <th scope="row"><strong>{d.name}, {d.area}</strong><small>{d.phone} · {date(d.createdAt)}</small></th>
      <td>{d.status}<br /><small>{t('Received', 'प्राप्त')} {d.received} · {t('Waiting', 'प्रतीक्षामा')} {d.waiting} · {t('Collected', 'लिइएको')} {d.collected}</small></td>
      <td>{d.status !== 'APPROVED' && button(d.id, 'approve', d.status === 'SUSPENDED' ? t('Reactivate', 'पुन: सक्रिय') : t('Approve', 'स्वीकृत गर्नुहोस्'))}
        {d.status === 'PENDING' && button(d.id, 'reject', t('Reject', 'अस्वीकार'))}
        {d.status === 'APPROVED' && button(d.id, 'suspend', t('Suspend', 'निलम्बन'))}</td>
    </tr>)}</tbody></table></div></section>
    <section><h2>{t('Complaints', 'गुनासो')}</h2>
      {!data.complaints.length ? <p>{t('No complaints.', 'कुनै गुनासो छैन।')}</p> : <ul>{data.complaints.map(c => <li key={c.id}>
        <p>{c.body}</p><small>{c.dealerName} · #{c.requestId} · {date(c.createdAt)} </small>
        <select aria-label={t('Status', 'अवस्था')} value={c.status} onChange={e => void act(c.id, e.target.value)}>{['OPEN', 'REVIEWING', 'RESOLVED'].map(s => <option key={s}>{s}</option>)}</select>
      </li>)}</ul>}
    </section>
    <section><h2>{t('Activity log', 'गतिविधि')}</h2><ul>{data.audit.map(a => <li key={a.id}>{date(a.createdAt)} · {a.dealerName} · {a.action}</li>)}</ul></section>
  </>
}
