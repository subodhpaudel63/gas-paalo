import { useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { LocationFields } from '../components/LocationFields'
import { IconHome, IconListNumbers, IconMessage, IconUserCircle } from '@tabler/icons-react'
import { Dashboard } from '../components/Dashboard'
import type { DealerQueue } from '../../shared/types'
import { ApiForm } from '../components/ApiForm'
import { Center, ErrorNote, Loading, PageHeader, StatGrid } from '../components/ui'
import { api, useResource } from '../lib/api'
import { phoneField } from '../lib/fields'
import { areaOf } from '../../shared/pokhara'
import { useLang } from '../lib/i18n'
import { History, Queue } from './DealerPanels'

export function SupplierAuth({ signup = false }: { signup?: boolean }) {
  const { t } = useLang()
  const navigate = useNavigate()
  const { state } = useLocation()
  const sent = !signup && state === 'registered'
  const fields = [{ ...phoneField(t('Mobile number', 'मोबाइल नम्बर')), autoComplete: 'username' },
    { name: 'password', label: t('Password', 'पासवर्ड'), type: 'password', autoComplete: signup ? 'new-password' : 'current-password', hint: signup ? t('At least 8 characters.', 'कम्तीमा ८ अक्षर।') : undefined }]
  const extra = [{ name: 'name', label: t('Shop name', 'पसलको नाम') }]
  return <Center>
    <PageHeader title={signup ? t('Register as a supplier', 'आपूर्तिकर्ता दर्ता') : t('Supplier login', 'आपूर्तिकर्ता लगइन')}
      lead={signup ? t('An administrator approves new dealers before they can log in.', 'नयाँ विक्रेतालाई एडमिनले स्वीकृत गरेपछि मात्र लगइन गर्न सकिन्छ।') : undefined} />
    {sent && <p role="status" className="notice success">{t('Registered. You can log in after approval.', 'दर्ता भयो। स्वीकृतिपछि लगइन गर्न सकिन्छ।')}</p>}
    <ApiForm key={String(signup)} fields={signup ? [...extra, ...fields] : fields} submit={signup ? t('Register', 'दर्ता गर्नुहोस्') : t('Log in', 'लगइन')}
      onSubmit={async values => {
        await api(signup ? '/dealer/signup' : '/dealer/login', values)
        navigate(signup ? '/supplier/login' : '/supplier', { state: signup ? 'registered' : null })
      }}>{signup && <LocationFields />}</ApiForm>
    <p><Link className="text-link" to={signup ? '/supplier/login' : '/supplier/register'}>{signup ? t('I have an account', 'मेरो खाता छ') : t('Register as a supplier', 'आपूर्तिकर्ता दर्ता')}</Link></p>
  </Center>
}

export function DealerPage() {
  const { t, lang } = useLang()
  const { data, error, reload } = useResource<DealerQueue>('/dealer/queue')
  const [notice, setNotice] = useState('')
  // Kept until the save succeeds, so a retry cannot count the same delivery twice.
  const [submitToken, setSubmitToken] = useState(() => crypto.randomUUID())
  if (error === 'login') return <Navigate to="/supplier/login" replace />
  if (!data) return error ? <ErrorNote code={error} retry={reload} /> : <Loading />
  const { dealer, rows, smsEnabled } = data
  const done = async (message: string) => { setNotice(message); await reload() }
  const stats = [{ label: t('Received', 'प्राप्त'), value: dealer.received }, { label: t('Available', 'उपलब्ध'), value: Math.max(0, dealer.received - dealer.offered - dealer.collected), tone: 'good' as const },
    { label: t('Offered', 'छुट्याइएको'), value: dealer.offered }, { label: t('Collected', 'लिइएको'), value: dealer.collected },
    { label: t('Waiting', 'प्रतीक्षामा'), value: dealer.waiting }, { label: t('Expired', 'म्याद सकिएको'), value: data.expired }]
  const pages = [{ to: '/supplier', label: t('Home', 'गृह'), icon: IconHome }, { to: '/supplier/queue', label: t('Queue', 'पालो'), icon: IconListNumbers, count: dealer.waiting },
    { to: '/supplier/messages', label: t('Messages', 'सन्देश'), icon: IconMessage }, { to: '/supplier/account', label: t('Account', 'खाता'), icon: IconUserCircle }]
  return <Dashboard label={t('Supplier', 'आपूर्तिकर्ता')} pages={pages} onNavigate={() => setNotice('')} onLogout={async () => { await api('/dealer/logout', {}); await reload() }}>
    {error && <ErrorNote code={error} retry={reload} />}
    {!smsEnabled && !data.demo && <p className="error-note">{t('SMS is not set up. Households will not receive their codes.', 'एसएमएस सेटअप छैन। घरपरिवारले कोड पाउने छैनन्।')}</p>}
    {notice && <p className="notice success" role="status">{notice}</p>}
    <Routes>
      <Route index element={<>
        <PageHeader title={dealer.name} lead={dealer.area} />
        <StatGrid items={stats} />
        <div className="card-grid">
      <section className="card"><h2>{t('Add stock', 'स्टक थप्नुहोस्')}</h2>
        <ApiForm className="form-stack" fields={[{ name: 'quantity', label: t('Cylinders received', 'प्राप्त सिलिन्डर'), type: 'number', inputMode: 'numeric', min: 1, max: 500 }]} submit={t('Add stock', 'स्टक थप्नुहोस्')}
          onSubmit={async v => { await api('/dealer/stock', { ...v, submitToken }); setSubmitToken(crypto.randomUUID()); await done(t('Stock added.', 'स्टक थपियो।')) }} />
      </section>
      <section className="card"><h2>{t('Verify pickup', 'पिकअप प्रमाणित गर्नुहोस्')}</h2>
        <ApiForm className="form-stack" fields={[{ name: 'code', label: t('Pickup code', 'पिकअप कोड'), inputMode: 'numeric', maxLength: 6 }]} submit={t('Verify pickup', 'पिकअप प्रमाणित गर्नुहोस्')}
          onSubmit={async v => { await api('/dealer/verify', v); await done(t('Pickup verified.', 'पिकअप प्रमाणित भयो।')) }} />
      </section>
      <section className="card"><h2>{t('Register walk-in', 'काउन्टरमा दर्ता')}</h2>
        <ApiForm className="form-stack" fields={[{ name: 'name', label: t('Full name', 'पूरा नाम') }, phoneField(t('Mobile number', 'मोबाइल नम्बर'))]} submit={t('Register', 'दर्ता गर्नुहोस्')}
          onSubmit={async v => { await api('/dealer/walkin', { ...v, language: lang }); await done(t('Household registered.', 'घरपरिवार दर्ता भयो।')) }} />
      </section>
        </div>
        <History part="stock" data={data} reload={reload} />
      </>} />
      <Route path="queue" element={<Queue rows={rows} />} />
      <Route path="messages" element={<History part="messages" data={data} reload={reload} />} />
      <Route path="account" element={<>
        <div className="card-grid">
      <section className="card"><h2>{t('Shop location', 'पसलको स्थान')}</h2>
        <ApiForm className="form-stack" fields={[]} submit={t('Save location', 'स्थान सुरक्षित गर्नुहोस्')}
          onSubmit={async v => { await api('/dealer/location', v); await done(t('Location saved.', 'स्थान सुरक्षित भयो।')); return false }}><LocationFields area={areaOf(dealer.area)?.en} /></ApiForm>
      </section>
        </div>
        <History part="account" data={data} reload={reload} />
      </>} />
      <Route path="*" element={<Navigate to="/supplier" replace />} />
    </Routes>
  </Dashboard>
}
