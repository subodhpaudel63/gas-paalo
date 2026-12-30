import { useMemo, useState } from 'react'
import { RefreshCw, Search, ShieldCheck } from 'lucide-react'
import type { Board as BoardData } from '../../shared/types'
import { Avatar, Badge, EmptyState, ErrorNote, Loading, PageHeader, StatGrid } from '../components/ui'
import { useResource } from '../lib/api'
import { useLang } from '../lib/i18n'
import { useToast } from '../lib/toast'

/** Public transparency board. Needs no login and receives counts only, never household data. */
export function Board() {
  const { t, num, time } = useLang()
  const { data, error, reload, updatedAt } = useResource<BoardData>('/board')
  const [search, setSearch] = useState('')
  const [spinning, setSpinning] = useState(false)
  const toast = useToast()
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (data?.dealers ?? []).filter(d => d.name.toLowerCase().includes(q) || d.area.toLowerCase().includes(q))
  }, [data, search])
  if (!data) return <div className="public-board">
    <PageHeader title={t('Public board', 'सार्वजनिक विवरण')} lead={t('Gas cylinders at each approved dealer. Anyone can see this page.', 'प्रत्येक स्वीकृत विक्रेतामा भएको ग्यास सिलिन्डर। यो पृष्ठ सबैले हेर्न सक्छन्।')} />
    {error ? <ErrorNote code={error} retry={reload} /> : <Loading />}
  </div>
  const sum = (key: 'received' | 'collected' | 'offered' | 'available' | 'waiting') => data.dealers.reduce((n, d) => n + d[key], 0)
  return <div className="public-board">
    <PageHeader title={t('Public board', 'सार्वजनिक विवरण')} lead={t('Gas cylinders at each approved dealer. Anyone can see this page.', 'प्रत्येक स्वीकृत विक्रेतामा भएको ग्यास सिलिन्डर। यो पृष्ठ सबैले हेर्न सक्छन्।')}>
      <div className="board-refresh">
        <span className="muted" aria-live="polite">{t('Updated', 'अपडेट')} {time(updatedAt)}</span>
        <button type="button" className="icon-button" aria-label={t('Refresh', 'ताजा गर्नुहोस्')} onClick={async () => { setSpinning(true); await reload(); setSpinning(false); toast(t('Board updated.', 'विवरण अपडेट भयो।'), 'info') }}>
          <RefreshCw size={18} className={spinning ? 'spin' : ''} aria-hidden="true" />
        </button>
      </div>
    </PageHeader>
    {error && <ErrorNote code={error} retry={reload} />}
    <StatGrid items={[
      { label: t('Available now', 'अहिले उपलब्ध'), value: sum('available'), tone: 'good' },
      { label: t('Offered, awaiting pickup', 'लिन बाँकी'), value: sum('offered') },
      { label: t('Waiting in queue', 'प्रतीक्षामा'), value: sum('waiting') },
      { label: t('Collected', 'लिइएको'), value: sum('collected') },
      { label: t('Received', 'प्राप्त'), value: sum('received') },
    ]} />
    <div className="field">
      <span className="field-label">{t('Find a dealer or area', 'विक्रेता वा क्षेत्र खोज्नुहोस्')}</span>
      <span className="input-box search-box"><Search size={18} className="input-icon" aria-hidden="true" />
        <input type="search" value={search} onChange={e => setSearch(e.target.value)} /></span>
    </div>
    {!data.dealers.length ? <EmptyState>{t('No approved dealers yet.', 'अहिलेसम्म कुनै स्वीकृत विक्रेता छैन।')}</EmptyState>
      : !shown.length ? <EmptyState icon={Search}>{t('No dealer matches your search.', 'खोजीसँग मिल्ने विक्रेता भेटिएन।')}</EmptyState>
      : <div className="table-shell"><table className="board-table">
        <caption className="sr-only">{t('Cylinders by dealer', 'विक्रेता अनुसार सिलिन्डर')}</caption>
        <thead><tr>
          <th scope="col">{t('Dealer', 'विक्रेता')}</th>
          <th scope="col">{t('Stock', 'मौज्दात')}</th>
          <th scope="col">{t('Available', 'उपलब्ध')}</th>
          <th scope="col">{t('Offered', 'छुट्याइएको')}</th>
          <th scope="col">{t('Waiting', 'प्रतीक्षामा')}</th>
          <th scope="col">{t('Collected', 'लिइएको')}</th>
          <th scope="col">{t('Received', 'प्राप्त')}</th>
        </tr></thead>
        <tbody>{shown.map(d => <tr key={d.id}>
          <th scope="row"><div className="person"><Avatar name={d.name} /><span><strong>{d.name}</strong><small>{d.area}</small></span></div></th>
          <td><Badge tone={d.available > 0 ? 'done' : 'muted'}>{d.available > 0 ? t('Cylinders available', 'सिलिन्डर उपलब्ध') : t('No cylinders now', 'अहिले सिलिन्डर छैन')}</Badge></td>
          <td data-label={t('Available', 'उपलब्ध')} className={d.available > 0 ? 'avail' : 'none'}>{num(d.available)}</td>
          <td data-label={t('Offered', 'छुट्याइएको')}>{num(d.offered)}</td>
          <td data-label={t('Waiting', 'प्रतीक्षामा')}>{num(d.waiting)}</td>
          <td data-label={t('Collected', 'लिइएको')}>{num(d.collected)}</td>
          <td data-label={t('Received', 'प्राप्त')}>{num(d.received)}</td>
        </tr>)}</tbody>
      </table></div>}
    <p className="small-print muted board-note"><ShieldCheck size={16} aria-hidden="true" /><span>{t('This page shows counts only. Names, phone numbers and pickup codes are never shown. Available = received − offered − collected.', 'यो पृष्ठले संख्या मात्र देखाउँछ। नाम, फोन नम्बर र उठाउने कोड कहिल्यै देखाइँदैन। उपलब्ध = प्राप्त − छुट्याइएको − लिइएको।')}</span>
    </p>
  </div>
}
