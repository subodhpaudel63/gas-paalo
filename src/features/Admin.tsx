import { useState } from 'react'
import { IconActivity, IconBuildingStore, IconLayoutDashboard, IconMessageReport } from '@tabler/icons-react'
import { Dashboard } from '../components/Dashboard'
import { Link, Navigate, Route, Routes } from 'react-router-dom'
import { ApiForm } from '../components/ApiForm'
import { Badge, Center, ConfirmButton, EmptyState, ErrorNote, PageHeader, StatGrid, type Tone } from '../components/ui'
import { useLang } from '../lib/i18n'

interface Data {
  dealers: { id: number; name: string; area: string; phone: string; status: string; createdAt: number; received: number; waiting: number; collected: number }[]
  totals: { households: number; requests: number }
  complaints: { id: number; body: string; status: string; createdAt: number; requestId: number; dealerName: string }[]
  audit: { id: number; action: string; createdAt: number; dealerName: string }[]
}

export function Admin() {
  const { t, date, num } = useLang()
  // Held in memory only, so a reload signs the admin out.
  const [token, setToken] = useState('')
  const [data, setData] = useState<Data>()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [filter, setFilter] = useState('')
  const call = async (key: string, path: string, body?: object) => {
    const res = await fetch(`/api/admin/${path}`, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' } })
    const json = await res.json()
    if (!res.ok) throw new Error(json.error)
    return json
  }
  const load = async (key: string) => setData(await call(key, 'overview') as Data)
  const act = async (id: number, action: string) => {
    setError(''); setNotice('')
    try { await call(token, 'action', { id, action }); await load(token); setNotice(t('Saved.', 'सुरक्षित भयो।')) } catch (e) { setError((e as Error).message) }
  }
  if (!data) return <Center>
    <PageHeader title={t('Admin', 'एडमिन')} lead={t('Enter the admin token. It is kept in memory only.', 'एडमिन टोकन लेख्नुहोस्। यो मेमोरीमा मात्र रहन्छ।')} />
    <ApiForm fields={[{ name: 'key', label: t('Admin token', 'एडमिन टोकन'), type: 'password' }]} submit={t('Open dashboard', 'ड्यासबोर्ड खोल्नुहोस्')}
      onSubmit={async v => { await load(v.key); setToken(v.key) }} />
  </Center>
  const count = (s: string) => data.dealers.filter(d => d.status === s).length
  const pending = count('PENDING')
  const open = data.complaints.filter(c => c.status !== 'RESOLVED').length
  const stats = [{ label: t('Suppliers', 'आपूर्तिकर्ता'), value: data.dealers.length }, { label: t('Approved', 'स्वीकृत'), value: count('APPROVED'), tone: 'good' as const },
    { label: t('Pending', 'पर्खाइमा'), value: pending, tone: pending ? 'alert' as const : undefined }, { label: t('Removed', 'हटाइएको'), value: count('SUSPENDED') },
    { label: t('Households', 'घरपरिवार'), value: data.totals.households }, { label: t('Requests', 'अनुरोध'), value: data.totals.requests }]
  const looks: Record<string, [Tone, string]> = { APPROVED: ['done', t('Approved', 'स्वीकृत')], PENDING: ['wait', t('Pending', 'पर्खाइमा')],
    REJECTED: ['bad', t('Rejected', 'अस्वीकृत')], SUSPENDED: ['muted', t('Removed', 'हटाइएको')] }
  const complaintStatus: Record<string, string> = { OPEN: t('Open', 'खुला'), REVIEWING: t('Reviewing', 'समीक्षामा'), RESOLVED: t('Resolved', 'समाधान भयो') }
  const shown = data.dealers.filter(d => !filter || d.status === filter)
  const ask = (d: Data['dealers'][number], action: 'approve' | 'reject' | 'suspend') => {
    const restore = d.status === 'SUSPENDED'
    const [label, title, question] = action === 'approve'
      ? [restore ? t('Restore', 'पुन: सक्रिय') : t('Approve', 'स्वीकृत गर्नुहोस्'), restore ? t('Restore supplier?', 'आपूर्तिकर्ता पुन: सक्रिय गर्ने?') : t('Approve supplier?', 'आपूर्तिकर्ता स्वीकृत गर्ने?'),
        t(`${d.name} will be able to log in and will appear on the public page.`, `${d.name} ले लगइन गर्न सक्नेछ र सार्वजनिक पृष्ठमा देखिनेछ।`)]
      : action === 'reject'
        ? [t('Reject', 'अस्वीकार'), t('Reject registration?', 'दर्ता अस्वीकार गर्ने?'), t(`${d.name} will not be able to log in.`, `${d.name} ले लगइन गर्न सक्ने छैन।`)]
        : [t('Remove', 'हटाउनुहोस्'), t('Remove supplier?', 'आपूर्तिकर्ता हटाउने?'),
          t(`${d.name} will be logged out and hidden from the public page. Its queue stops moving. You can restore it later.`, `${d.name} लगआउट हुनेछ र सार्वजनिक पृष्ठबाट हट्नेछ। यसको पालो रोकिनेछ। पछि पुन: सक्रिय गर्न सकिन्छ।`)]
    return <ConfirmButton label={label} title={title} question={question} good={action === 'approve'} onConfirm={() => act(d.id, action)} />
  }
  const pages = [{ to: '/admin', label: t('Overview', 'सारांश'), icon: IconLayoutDashboard }, { to: '/admin/suppliers', label: t('Suppliers', 'आपूर्तिकर्ता'), icon: IconBuildingStore, count: pending },
    { to: '/admin/complaints', label: t('Complaints', 'गुनासो'), icon: IconMessageReport, count: open }, { to: '/admin/activity', label: t('Activity', 'गतिविधि'), icon: IconActivity }]
  return <Dashboard label={t('Admin', 'एडमिन')} pages={pages} onNavigate={() => { setNotice(''); setError('') }} onLogout={() => { setData(undefined); setToken('') }}>
      {error && <ErrorNote code={error} />}
      {notice && <p className="notice success" role="status">{notice}</p>}
      <Routes>
        <Route index element={<>
          <PageHeader title={t('Overview', 'सारांश')} />
          <StatGrid items={stats} />
          {pending > 0 && <p className="notice"><Link className="text-link" to="/admin/suppliers" onClick={() => setFilter('PENDING')}>{t('Review suppliers waiting for approval', 'स्वीकृति पर्खिरहेका आपूर्तिकर्ता हेर्नुहोस्')} ({num(pending)})</Link></p>}
        </>} />
        <Route path="suppliers" element={<>
          <PageHeader title={t('Suppliers', 'आपूर्तिकर्ता')} />
          <div className="chips">{['', 'PENDING', 'APPROVED', 'SUSPENDED', 'REJECTED'].map(s => <button type="button" key={s} aria-pressed={filter === s} onClick={() => setFilter(s)}>{s ? looks[s][1] : t('All', 'सबै')} ({num(s ? count(s) : data.dealers.length)})</button>)}</div>
          {!shown.length ? <EmptyState>{t('No suppliers here.', 'यहाँ कुनै आपूर्तिकर्ता छैन।')}</EmptyState> :
          <ul className="supplier-cards">{shown.map(d => { const [tone, label] = looks[d.status] ?? ['muted', d.status]; return <li key={d.id}>
            <div className="row"><strong>{d.name}</strong><Badge tone={tone}>{label}</Badge></div>
            <small className="muted">{d.area}, {d.phone}<br />{date(d.createdAt)}</small>
            <small>{t('Received', 'प्राप्त')} {num(d.received)}, {t('Waiting', 'प्रतीक्षामा')} {num(d.waiting)}, {t('Collected', 'लिइएको')} {num(d.collected)}</small>
            <div className="row end">{d.status === 'PENDING' && ask(d, 'reject')}{d.status !== 'APPROVED' && ask(d, 'approve')}{d.status === 'APPROVED' && ask(d, 'suspend')}</div>
          </li> })}</ul>}
        </>} />
        <Route path="complaints" element={<><PageHeader title={t('Complaints', 'गुनासो')} />
      {!data.complaints.length ? <EmptyState>{t('No complaints.', 'कुनै गुनासो छैन।')}</EmptyState> : <ul className="list-cards">{data.complaints.map(c => <li key={c.id} className="card">
        <p>{c.body}</p><small className="muted">{c.dealerName} · #{num(c.requestId)} · {date(c.createdAt)}</small>
        <span className="input-box select-box compact"><select aria-label={t('Status', 'अवस्था')} value={c.status} onChange={e => void act(c.id, e.target.value)}>
          {['OPEN', 'REVIEWING', 'RESOLVED'].map(s => <option key={s} value={s}>{complaintStatus[s]}</option>)}</select></span>
      </li>)}</ul>}
    </>} />
        <Route path="activity" element={<><PageHeader title={t('Activity log', 'गतिविधि')} />
      {!data.audit.length ? <EmptyState>{t('No activity yet.', 'अहिलेसम्म गतिविधि छैन।')}</EmptyState> :
        <ul className="log">{data.audit.map(a => <li key={a.id}><time>{date(a.createdAt)}</time><span>{a.dealerName}</span><span>{a.action}</span></li>)}</ul>}
    </>} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
  </Dashboard>
}
