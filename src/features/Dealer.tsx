import { useState } from 'react'
import type { DealerQueue } from '../../shared/types'
import { ApiForm } from '../components/ApiForm'
import { api, useResource } from '../lib/api'
import { useLang } from '../lib/i18n'
import { History, Queue } from './DealerPanels'

function Auth({ done }: { done: () => Promise<unknown> }) {
  const { t } = useLang()
  const [signup, setSignup] = useState(false)
  const [sent, setSent] = useState(false)
  const fields = [{ name: 'phone', label: t('Mobile number', 'मोबाइल नम्बर'), type: 'tel' }, { name: 'password', label: t('Password', 'पासवर्ड'), type: 'password' }]
  const extra = [{ name: 'name', label: t('Shop name', 'पसलको नाम') }, { name: 'area', label: t('Area', 'क्षेत्र') }]
  return <>
    <h1>{signup ? t('Register as a dealer', 'विक्रेता दर्ता') : t('Dealer login', 'विक्रेता लगइन')}</h1>
    {sent && <p role="status" className="notice">{t('Registered. You can log in after approval.', 'दर्ता भयो। स्वीकृतिपछि लगइन गर्न सकिन्छ।')}</p>}
    <ApiForm key={String(signup)} fields={signup ? [...extra, ...fields] : fields} submit={signup ? t('Register', 'दर्ता गर्नुहोस्') : t('Log in', 'लगइन')}
      onSubmit={async values => {
        await api(signup ? '/dealer/signup' : '/dealer/login', values)
        if (signup) { setSignup(false); setSent(true) } else await done()
      }} />
    <p><button className="text-link" onClick={() => setSignup(!signup)}>{signup ? t('I have an account', 'मेरो खाता छ') : t('Register a new dealer', 'नयाँ विक्रेता दर्ता')}</button></p>
  </>
}

export function DealerPage() {
  const { t, lang, problem } = useLang()
  const { data, error, reload } = useResource<DealerQueue>('/dealer/queue')
  const [notice, setNotice] = useState('')
  // Kept until the save succeeds, so a retry cannot count the same delivery twice.
  const [submitToken, setSubmitToken] = useState(() => crypto.randomUUID())
  if (error === 'login') return <Auth done={reload} />
  if (!data) return <p role="status">{error ? problem(error) : t('Loading…', 'लोड हुँदैछ…')}</p>
  const { dealer, rows, smsEnabled } = data
  const done = async (message: string) => { setNotice(message); await reload() }
  const stats = [[t('Received', 'प्राप्त'), dealer.received], [t('Available', 'उपलब्ध'), dealer.received - dealer.offered - dealer.collected], [t('Offered', 'छुट्याइएको'), dealer.offered], [t('Collected', 'लिइएको'), dealer.collected], [t('Waiting', 'प्रतीक्षामा'), dealer.waiting], [t('Expired', 'म्याद सकिएको'), data.expired]]
  return <>
    <div className="page-heading">
      <h1>{dealer.name}</h1>
      <button className="quiet-button" onClick={async () => { await api('/dealer/logout', {}); await reload() }}>{t('Log out', 'लगआउट')}</button>
    </div>
    {!smsEnabled && <p className="error-note">{t('SMS is not set up. Walk-in households will not receive their codes.', 'एसएमएस सेटअप छैन। काउन्टरबाट दर्ता भएकाले कोड पाउने छैनन्।')}</p>}
    {notice && <p className="notice" role="status">{notice}</p>}
    <section className="stats-strip"><dl className="stats-list" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(7rem, 1fr))' }}>{stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>
    <section>
      <ApiForm fields={[{ name: 'quantity', label: t('Cylinders received', 'प्राप्त सिलिन्डर'), type: 'number' }]} submit={t('Add stock', 'स्टक थप्नुहोस्')}
        onSubmit={async v => { await api('/dealer/stock', { ...v, submitToken }); setSubmitToken(crypto.randomUUID()); await done(t('Stock added.', 'स्टक थपियो।')) }} />
    </section>
    <section>
      <ApiForm fields={[{ name: 'code', label: t('Pickup code', 'पिकअप कोड') }]} submit={t('Verify pickup', 'पिकअप प्रमाणित गर्नुहोस्')}
        onSubmit={async v => { await api('/dealer/verify', v); await done(t('Pickup verified.', 'पिकअप प्रमाणित भयो।')) }} />
    </section>
    <section>
      <h2>{t('Register walk-in', 'काउन्टरमा दर्ता')}</h2>
      <ApiForm fields={[{ name: 'name', label: t('Full name', 'पूरा नाम') }, { name: 'phone', label: t('Mobile number', 'मोबाइल नम्बर'), type: 'tel' }]} submit={t('Register', 'दर्ता गर्नुहोस्')}
        onSubmit={async v => { await api('/dealer/walkin', { ...v, language: lang }); await done(t('Household registered.', 'घरपरिवार दर्ता भयो।')) }} />
    </section>
    <Queue rows={rows} />
    <History data={data} reload={reload} />
  </>
}
