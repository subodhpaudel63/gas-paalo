import { lazy, Suspense, useMemo, useState } from 'react'
import { LocateFixed, MapPin, RefreshCw, Search, ShieldCheck } from 'lucide-react'
import type { Board as BoardData } from '../../shared/types'
import { Badge, EmptyState, ErrorNote, Loading, PageHeader, StatGrid } from '../components/ui'
import { useResource } from '../lib/api'
import { useLang } from '../lib/i18n'
import { AREAS, ZONES, areaOf, km, type Point } from '../../shared/pokhara'

const SupplierMap = lazy(() => import('./SupplierMap'))

/** Public transparency board. Needs no login and receives counts only, never household data. */
export function Board() {
  const { t, num, time, lang } = useLang()
  const { data, error, reload, updatedAt } = useResource<BoardData>('/board')
  const [search, setSearch] = useState('')
  const [spinning, setSpinning] = useState(false)
  const [area, setArea] = useState('')
  const [me, setMe] = useState<Point>()
  const [geoError, setGeoError] = useState(false)
  const view = useMemo(() => {
    const q = search.trim().toLowerCase()
    const shown = (data?.dealers ?? []).filter(d => (d.name.toLowerCase().includes(q) || d.area.toLowerCase().includes(q)) && (!area || areaOf(d.area)?.en === area))
      .map(d => {
        const exact = d.lat !== null && d.lng !== null
        const at = exact ? { lat: d.lat!, lng: d.lng! } : areaOf(d.area)
        return { ...d, at, exact, away: me && at ? km(me, at) : undefined }
      }).sort((a, b) => (a.away ?? 1e9) - (b.away ?? 1e9))
    const pins = shown.flatMap(d => d.at ? [{ id: d.id, lat: d.at.lat, lng: d.at.lng, exact: d.exact, open: d.available > 0, label: `${d.name}, ${d.area}` }] : [])
    const best = me ? shown.find(d => d.available > 0 && d.at) : undefined
    return { shown, pins, best, nearest: pins.find(p => p.id === best?.id) }
  }, [data, search, area, me])
  const distance = (n: number) => `${num(Math.round(n * 10) / 10)} ${t('km', 'कि.मी.')}`
  const { shown, pins, best, nearest } = view
  if (!data) return <>
    <PageHeader title={t('Public board', 'सार्वजनिक विवरण')} />
    {error ? <ErrorNote code={error} retry={reload} /> : <Loading />}
  </>
  const sum = (key: 'received' | 'collected' | 'offered' | 'available' | 'waiting') => data.dealers.reduce((n, d) => n + d[key], 0)
  return <>
    <PageHeader title={t('Public board', 'सार्वजनिक विवरण')}
      lead={t('Gas cylinders at each approved dealer. Anyone can see this page.', 'प्रत्येक स्वीकृत विक्रेताकहाँ रहेका ग्यास सिलिन्डर। यो पृष्ठ सबैले हेर्न सक्छन्।')}>
      <div className="board-refresh">
        <span className="muted" aria-live="polite">{t('Updated', 'अपडेट')} {time(updatedAt)}</span>
        <button type="button" className="icon-button" aria-label={t('Refresh', 'ताजा गर्नुहोस्')} onClick={async () => { setSpinning(true); await reload(); setSpinning(false) }}>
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
    <section>
      <div className="filter-bar">
        <button type="button" className="button primary" onClick={() => navigator.geolocation.getCurrentPosition(
          p => { setGeoError(false); setArea(''); setSearch(''); setMe({ lat: p.coords.latitude, lng: p.coords.longitude }) }, () => setGeoError(true))}>
          <LocateFixed size={16} aria-hidden="true" />{t('Near me', 'मेरो नजिक')}</button>
        <label className="field"><span className="field-label">{t('Area', 'क्षेत्र')}</span>
          <span className="input-box select-box"><select value={area} onChange={e => setArea(e.target.value)}>
            <option value="">{t('All areas', 'सबै क्षेत्र')} ({num(data.dealers.length)})</option>
            {ZONES.map(z => {
              const items = z.areas.map(name => ({ a: AREAS.find(x => x.en === name)!, n: data.dealers.filter(d => areaOf(d.area)?.en === name).length })).filter(i => i.n || i.a.en === area)
              return items.length > 0 && <optgroup key={z.en} label={z[lang]}>{items.map(i => <option key={i.a.en} value={i.a.en}>{i.a[lang]} ({num(i.n)})</option>)}</optgroup>
            })}
          </select></span></label>
        <label className="field"><span className="field-label">{t('Supplier name', 'आपूर्तिकर्ताको नाम')}</span>
          <span className="input-box search-box"><Search size={18} className="input-icon" aria-hidden="true" />
            <input type="search" value={search} onChange={e => setSearch(e.target.value)} /></span></label>
      </div>
      <div className="near-bar">
        <span role="status">{geoError ? t('Location not available. Choose an area instead.', 'स्थान उपलब्ध भएन। क्षेत्र छान्नुहोस्।')
          : best ? <>{t('Nearest with cylinders', 'सिलिन्डर भएको सबैभन्दा नजिक')}: <strong>{best.name}</strong>, {distance(best.away!)} {t('straight line', 'सीधा दूरी')}{' '}
            <a className="text-link" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${best.at!.lat},${best.at!.lng}`}>{t('Directions', 'बाटो हेर्नुहोस्')}</a></>
          : `${t('Suppliers shown', 'देखाइएका आपूर्तिकर्ता')}: ${num(shown.length)}`}</span>
        {(area || search || me) && <button type="button" className="text-link" onClick={() => { setArea(''); setSearch(''); setMe(undefined); setGeoError(false) }}>{t('Clear filters', 'फिल्टर हटाउनुहोस्')}</button>}
      </div>
      <Suspense fallback={<Loading />}><SupplierMap pins={pins} me={me} nearest={nearest} /></Suspense>
      <p className="muted small-print">{t('Warmer colours mean more suppliers. Green has cylinders, grey has none. A dashed ring is an approximate area position.', 'न्यानो रङ भनेको धेरै आपूर्तिकर्ता। हरियोमा सिलिन्डर छ, खैरोमा छैन। थोप्ले घेरा अनुमानित स्थान हो।')}</p>
      {!data.dealers.length ? <EmptyState>{t('No approved dealers yet.', 'अहिलेसम्म कुनै स्वीकृत विक्रेता छैन।')}</EmptyState>
        : !shown.length ? <EmptyState icon={Search}>{t('No dealer matches your search.', 'खोजीसँग मिल्ने विक्रेता भेटिएन।')}</EmptyState>
        : <div className="table-shell"><table className="data-table stack-table">
          <caption className="sr-only">{t('Cylinders by dealer', 'विक्रेता अनुसार सिलिन्डर')}</caption>
          <thead><tr>
            <th scope="col">{t('Dealer', 'विक्रेता')}</th><th scope="col" className="num">{t('Available', 'उपलब्ध')}</th><th scope="col" className="num">{t('Offered', 'छुट्याइएको')}</th>
            <th scope="col" className="num">{t('Waiting', 'प्रतीक्षामा')}</th><th scope="col" className="num">{t('Collected', 'लिइएको')}</th><th scope="col" className="num">{t('Received', 'प्राप्त')}</th>
          </tr></thead>
          <tbody>{shown.map(d => <tr key={d.id}>
            <th scope="row" className="cell-main"><strong>{d.name}</strong>
              <small className="place"><MapPin size={14} aria-hidden="true" />{d.area}{d.away !== undefined && `, ${distance(d.away)}`}</small>
              <Badge tone={d.available > 0 ? 'done' : 'muted'}>{d.available > 0 ? t('Cylinders available', 'सिलिन्डर उपलब्ध') : t('No cylinders now', 'अहिले सिलिन्डर छैन')}</Badge></th>
            <td className="num strong" data-label={t('Available', 'उपलब्ध')}>{num(d.available)}</td>
            <td className="num" data-label={t('Offered', 'छुट्याइएको')}>{num(d.offered)}</td>
            <td className="num" data-label={t('Waiting', 'प्रतीक्षामा')}>{num(d.waiting)}</td>
            <td className="num" data-label={t('Collected', 'लिइएको')}>{num(d.collected)}</td>
            <td className="num" data-label={t('Received', 'प्राप्त')}>{num(d.received)}</td>
          </tr>)}</tbody>
        </table></div>}
    </section>
    <p className="privacy-note"><ShieldCheck size={16} aria-hidden="true" />
      {t('This page shows counts only. Names, phone numbers and pickup codes are never shown. Available = received − offered − collected.',
        'यो पृष्ठमा सङ्ख्या मात्र देखिन्छ। नाम, फोन नम्बर र पिकअप कोड कहिल्यै देखाइँदैन। उपलब्ध = प्राप्त − छुट्याइएको − लिइएको।')}</p>
  </>
}
