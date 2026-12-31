import { useState } from 'react'
import { IconActivity, IconBuildingStore, IconLayoutDashboard, IconMessageReport, IconPackage, IconCircleCheck, IconUserCheck, IconUserX, IconBan, type Icon } from '@tabler/icons-react'
import { Dashboard } from '../components/Dashboard'
import { Link, Navigate, Route, Routes } from 'react-router-dom'
import { ApiForm } from '../components/ApiForm'
import { Avatar, Badge, Center, ConfirmButton, EmptyState, PageHeader, StatGrid, type Tone } from '../components/ui'
import { useLang } from '../lib/i18n'
import { useToast } from '../lib/toast'

interface Data {
  dealers: { id: number; name: string; area: string; phone: string; status: string; createdAt: number; received: number; waiting: number; collected: number }[]
  totals: { households: number; requests: number }
  complaints: { id: number; body: string; status: string; createdAt: number; requestId: number; dealerName: string }[]
  audit: { id: number; action: string; createdAt: number; dealerName: string }[]
}

export function Admin() {
  const { t, date, when, time, num, problem } = useLang()
  const toast = useToast()
  // Held in memory only, so a reload signs the admin out.
  const [token, setToken] = useState('')
  const [data, setData] = useState<Data>()
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')
  const [loadedAt, setLoadedAt] = useState(0)
  const call = async (key: string, path: string, body?: object) => {
    const res = await fetch(`/api/admin/${path}`, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' } })
    const json = await res.json()
    if (!res.ok) throw new Error(json.error)
    return json
  }
  const load = async (key: string) => { setData(await call(key, 'overview') as Data); setLoadedAt(() => Date.now()) }
  const act = async (id: number, action: string) => {
    const saved: Record<string, string> = { approve: t('Supplier approved.', 'आपूर्तिकर्ता स्वीकृत भयो।'), reject: t('Registration rejected.', 'दर्ता अस्वीकार गरियो।'), suspend: t('Supplier removed.', 'आपूर्तिकर्ता हटाइयो।') }
    try { await call(token, 'action', { id, action }); await load(token); toast(saved[action] ?? t('Complaint updated.', 'गुनासो अद्यावधिक भयो।')) }
    catch (e) { toast(problem((e as Error).message), 'error') }
  }
  if (!data) return <Center>
    <PageHeader title={t('Admin', 'एडमिन')} />
    <ApiForm fields={[{ name: 'key', label: t('Admin token', 'एडमिन टोकन'), type: 'password' }]} submit={t('Open dashboard', 'ड्यासबोर्ड खोल्नुहोस्')}
      onSubmit={async v => { await load(v.key); setToken(v.key); toast(t('Logged in as admin.', 'एडमिनका रूपमा लगइन भयो।')) }} />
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
  const q = search.trim().toLowerCase()
  const matches = (d: Data['dealers'][number]) => d.name.toLowerCase().includes(q) || d.area.toLowerCase().includes(q) || d.phone.includes(q)
  const ask = (d: Data['dealers'][number], action: 'approve' | 'reject' | 'suspend') => {
    const className = `button small ${action === 'approve' ? 'primary' : 'secondary'}`
    const restore = d.status === 'SUSPENDED'
    const [label, title, question] = action === 'approve'
      ? [restore ? t('Restore', 'पुन: सक्रिय') : t('Approve', 'स्वीकृत गर्नुहोस्'), restore ? t('Restore supplier?', 'आपूर्तिकर्ता पुन: सक्रिय गर्ने?') : t('Approve supplier?', 'आपूर्तिकर्ता स्वीकृत गर्ने?'),
        t(`${d.name} will be able to log in and will appear on the public page.`, `${d.name} ले लगइन गर्न सक्नेछ र सार्वजनिक पृष्ठमा देखिनेछ।`)]
      : action === 'reject'
        ? [t('Reject', 'अस्वीकार'), t('Reject registration?', 'दर्ता अस्वीकार गर्ने?'), t(`${d.name} will not be able to log in.`, `${d.name} ले लगइन गर्न सक्ने छैन।`)]
        : [t('Remove', 'हटाउनुहोस्'), t('Remove supplier?', 'आपूर्तिकर्ता हटाउने?'),
          t(`${d.name} will be logged out and hidden from the public page. Its queue stops moving. You can restore it later.`, `${d.name} लगआउट हुनेछ र सार्वजनिक पृष्ठबाट हट्नेछ। यसको पालो रोकिनेछ। पछि पुन: सक्रिय गर्न सकिन्छ।`)]
    return <ConfirmButton label={label} title={title} question={question} good={action === 'approve'} className={className} onConfirm={() => act(d.id, action)} />
  }
  const pages = [{ to: '/admin', label: t('Overview', 'सारांश'), icon: IconLayoutDashboard }, { to: '/admin/suppliers', label: t('Suppliers', 'आपूर्तिकर्ता'), icon: IconBuildingStore, count: pending },
    { to: '/admin/complaints', label: t('Complaints', 'गुनासो'), icon: IconMessageReport, count: open }, { to: '/admin/activity', label: t('Activity', 'गतिविधि'), icon: IconActivity }]
  // What the log stores, in words, plus a glyph and a tone so the timeline reads at a glance.
  const activity = (action: string): { title: string; ref: string; icon: Icon; tone: Tone } => {
    const [stock, pickup] = [action.match(/^Stock added: (\d+)/), action.match(/^Pickup verified: request (\d+)/)]
    if (stock) return { title: t(`Stock added: ${num(Number(stock[1]))} cylinders`, `स्टक थपियो: ${num(Number(stock[1]))} सिलिन्डर`), ref: '', icon: IconPackage, tone: 'ready' }
    if (pickup) return { title: t('Pickup verified', 'पिकअप प्रमाणित'), ref: `#${num(Number(pickup[1]))} · `, icon: IconCircleCheck, tone: 'done' }
    const titles: Record<string, [string, Icon, Tone]> = {
      Approved: [t('Supplier approved', 'आपूर्तिकर्ता स्वीकृत'), IconUserCheck, 'done'],
      REJECTED: [t('Supplier rejected', 'आपूर्तिकर्ता अस्वीकृत'), IconUserX, 'bad'],
      SUSPENDED: [t('Supplier removed', 'आपूर्तिकर्ता हटाइयो'), IconBan, 'muted'],
    }
    const [title, icon, tone] = titles[action] ?? [action, IconActivity, 'muted' as Tone]
    return { title, ref: '', icon, tone }
  }
  // Groups a sorted-by-time list into day headers: "Today", "Yesterday", or a date.
  const dayLabel = (at: number) => { const d = new Date(at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kathmandu' })
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kathmandu' })
    // eslint-disable-next-line react-hooks/purity -- a relative day label must read the clock
    const yesterday = new Date(Date.now() - 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kathmandu' })
    return d === today ? t('Today', 'आज') : d === yesterday ? t('Yesterday', 'हिजो') : date(at).split(',')[0] }
  const dealerPanel = (list: Data['dealers']) => {
    const found = list.filter(matches)
    return <section className="panel">
      <div className="panel-head"><h2>{t('Suppliers', 'आपूर्तिकर्ता')}</h2>
        <input type="search" className="panel-search" aria-label={t('Search name, area or phone', 'नाम, क्षेत्र वा फोन खोज्नुहोस्')} placeholder={t('Search supplier or area', 'आपूर्तिकर्ता वा क्षेत्र खोज्नुहोस्')} value={search} onChange={e => setSearch(e.target.value)} /></div>
      {!found.length ? <EmptyState>{t('No suppliers here.', 'यहाँ कुनै आपूर्तिकर्ता छैन।')}</EmptyState> :
        <div className="panel-scroll"><table className="panel-table">
          <thead><tr><th scope="col">{t('Supplier', 'आपूर्तिकर्ता')}</th><th scope="col">{t('Status', 'अवस्था')}</th><th scope="col">{t('Stock and queue', 'स्टक र पालो')}</th><th scope="col" className="end">{t('Actions', 'कार्य')}</th></tr></thead>
          <tbody>{found.map(d => { const [tone, label] = looks[d.status] ?? ['muted', d.status]; return <tr key={d.id}>
            <th scope="row"><div className="person"><Avatar name={d.name} /><span><strong>{d.name}</strong><small>{d.area} · {d.phone}</small></span></div></th>
            <td data-label={t('Status', 'अवस्था')}><Badge tone={tone}>{label}</Badge></td>
            <td data-label={t('Stock and queue', 'स्टक र पालो')}><span><strong>{d.received ? t(`${num(d.received)} received`, `${num(d.received)} प्राप्त`) : t('No stock yet', 'स्टक छैन')}</strong>
              {(d.received > 0 || d.waiting > 0) && <small>{t(`${num(d.waiting)} waiting · ${num(d.collected)} collected`, `${num(d.waiting)} प्रतीक्षामा · ${num(d.collected)} लिइएको`)}</small>}</span></td>
            <td className="end"><div className="actions">{d.status !== 'APPROVED' && ask(d, 'approve')}{d.status === 'PENDING' && ask(d, 'reject')}{d.status === 'APPROVED' && ask(d, 'suspend')}</div></td>
          </tr> })}</tbody>
        </table></div>}
    </section>
  }
  const complaintPanel = (limit?: number) => <section className="panel">
    <div className="panel-head ruled"><h2>{t('Complaints', 'गुनासो')}</h2><span className="muted">{num(open)} {t('open', 'खुला')}</span></div>
    {!data.complaints.length ? <EmptyState>{t('No complaints.', 'कुनै गुनासो छैन।')}</EmptyState> : <ul className="panel-list">{data.complaints.slice(0, limit).map(c => <li key={c.id}>
      <p>{c.body}</p><small>{c.dealerName} · #{num(c.requestId)} · {when(c.createdAt)}</small>
      <span className="input-box select-box compact"><select aria-label={t('Status', 'अवस्था')} value={c.status} onChange={e => void act(c.id, e.target.value)}>
        {['OPEN', 'REVIEWING', 'RESOLVED'].map(s => <option key={s} value={s}>{complaintStatus[s]}</option>)}</select></span>
    </li>)}</ul>}
    {limit !== undefined && data.complaints.length > limit && <Link className="panel-more" to="/admin/complaints">{t('See all complaints', 'सबै गुनासो हेर्नुहोस्')}</Link>}
  </section>
  const activityPanel = (limit?: number) => {
    const full = limit === undefined
    const rows = data.audit.slice(0, limit)
    // Full page: cluster into day groups and render as a connected timeline with a glyph per kind of event.
    const groups: { label: string; items: Data['audit'] }[] = []
    for (const a of rows) { const label = dayLabel(a.createdAt); const last = groups[groups.length - 1]
      if (last && last.label === label) last.items.push(a); else groups.push({ label, items: [a] }) }
    return <section className="panel">
      <div className="panel-head ruled"><h2>{t('Activity log', 'गतिविधि')}</h2>{full && <span className="muted">{num(data.audit.length)} {t('events', 'घटना')}</span>}</div>
      {!rows.length ? <EmptyState>{t('No activity yet.', 'अहिलेसम्म गतिविधि छैन।')}</EmptyState>
        : full ? <div className="timeline">{groups.map(g => <div className="timeline-group" key={g.label}>
            <h3 className="timeline-day">{g.label}</h3>
            {g.items.map(a => { const { title, ref, icon: Glyph, tone } = activity(a.action); return <div className="timeline-item" key={a.id}>
              <span className={`timeline-dot ${tone}`}><Glyph size={16} aria-hidden="true" /></span>
              <div className="timeline-body">
                <div><strong>{title}</strong><small>{a.dealerName}{ref && ` · ${ref.replace(/ · $/, '')}`}</small></div>
                <time className="timeline-time" dateTime={new Date(a.createdAt).toISOString()} title={date(a.createdAt)}>{time(a.createdAt)}</time>
              </div>
            </div> })}
          </div>)}</div>
        : <ul className="panel-list log-list">{rows.map(a => { const { title, ref, icon: Glyph, tone } = activity(a.action); return <li key={a.id} className="log-row">
            <span className={`timeline-dot small ${tone}`}><Glyph size={14} aria-hidden="true" /></span>
            <span><strong>{title}</strong><small>{a.dealerName} · {ref}<time dateTime={new Date(a.createdAt).toISOString()} title={date(a.createdAt)}>{when(a.createdAt)}</time></small></span>
          </li> })}</ul>}
      {limit !== undefined && data.audit.length > limit && <Link className="panel-more" to="/admin/activity">{t('See all activity', 'सबै गतिविधि हेर्नुहोस्')}</Link>}
    </section>
  }
  return <Dashboard label={t('Admin', 'एडमिन')} pages={pages} onLogout={() => { setData(undefined); setToken(''); toast(t('Logged out.', 'लगआउट भयो।'), 'info') }}>
      <Routes>
        <Route index element={<>
          <PageHeader title={t('Overview', 'सारांश')} lead={`${t('Updated', 'अपडेट')} ${time(loadedAt)}`} />
          <StatGrid items={stats} />
          <div className="dash admin-dash">
            <div className="dash-col">
              {pending > 0 && <div className="alert-bar"><strong>{t(`Suppliers waiting for approval: ${num(pending)}`, `स्वीकृति पर्खिरहेका आपूर्तिकर्ता: ${num(pending)}`)}</strong>
                <Link className="text-link" to="/admin/suppliers" onClick={() => setFilter('PENDING')}>{t('Review now', 'हेर्नुहोस्')}</Link></div>}
              {dealerPanel(data.dealers)}
            </div>
            <div className="dash-col">{complaintPanel(3)}{activityPanel(5)}</div>
          </div>
        </>} />
        <Route path="suppliers" element={<>
          <PageHeader title={t('Suppliers', 'आपूर्तिकर्ता')} />
          <div className="chips">{['', 'PENDING', 'APPROVED', 'SUSPENDED', 'REJECTED'].map(s => <button type="button" key={s} aria-pressed={filter === s} onClick={() => setFilter(s)}>{s ? looks[s][1] : t('All', 'सबै')} ({num(s ? count(s) : data.dealers.length)})</button>)}</div>
          {dealerPanel(data.dealers.filter(d => !filter || d.status === filter))}
        </>} />
        <Route path="complaints" element={<><PageHeader title={t('Complaints', 'गुनासो')} />{complaintPanel()}</>} />
        <Route path="activity" element={<><PageHeader title={t('Activity log', 'गतिविधि')} />{activityPanel()}</>} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
  </Dashboard>
}
