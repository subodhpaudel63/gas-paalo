import { useState } from 'react'
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { LocationFields } from '../components/LocationFields'
import { IconHome, IconListNumbers, IconMessage, IconUserCircle } from '@tabler/icons-react'
import { Dashboard } from '../components/Dashboard'
import type { DealerQueue } from '../../shared/types'
import { ApiForm } from '../components/ApiForm'
import { Avatar, Badge, Center, ErrorNote, Loading, PageHeader, StatGrid } from '../components/ui'
import { FormDialog } from '../components/FormDialog'
import { DragSheet } from '../components/DragSheet'
import { api, useResource } from '../lib/api'
import { phoneField } from '../lib/fields'
import { areaOf } from '../../shared/pokhara'
import { useLang } from '../lib/i18n'
import { useToast } from '../lib/toast'
import { History, Queue } from './DealerPanels'

export function SupplierAuth({ signup = false }: { signup?: boolean }) {
  const { t } = useLang()
  const navigate = useNavigate()
  const toast = useToast()
  const fields = [{ ...phoneField(t('Mobile number', 'मोबाइल नम्बर')), autoComplete: 'username' },
    { name: 'password', label: t('Password', 'पासवर्ड'), type: 'password', autoComplete: signup ? 'new-password' : 'current-password', hint: signup ? t('8 or more characters, with a letter and a number.', 'अक्षर र अङ्क सहित कम्तीमा ८।') : undefined }]
  const extra = [{ name: 'name', label: t('Shop name', 'पसलको नाम'), check: 'shop' as const }]
  const Box = signup ? DragSheet : Center
  return <Box>
    <PageHeader title={signup ? t('Register as a supplier', 'आपूर्तिकर्ता दर्ता') : t('Supplier login', 'आपूर्तिकर्ता लगइन')} />
    <ApiForm key={String(signup)} fields={signup ? [...extra, ...fields] : fields} submit={signup ? t('Register', 'दर्ता गर्नुहोस्') : t('Log in', 'लगइन')}
      onSubmit={async values => {
        await api(signup ? '/dealer/signup' : '/dealer/login', values)
        toast(signup ? t('Registered. You can log in after approval.', 'दर्ता भयो। स्वीकृतिपछि लगइन गर्न सकिन्छ।') : t('Logged in. Welcome back.', 'लगइन भयो। स्वागत छ।'))
        navigate(signup ? '/supplier/login' : '/supplier')
      }}>{signup && <LocationFields />}</ApiForm>
    <p><Link className="text-link" to={signup ? '/supplier/login' : '/supplier/register'}>{signup ? t('I have an account', 'मेरो खाता छ') : t('Register as a supplier', 'आपूर्तिकर्ता दर्ता')}</Link></p>
  </Box>
}

export function DealerPage() {
  const { t, lang, num, time } = useLang()
  const { data, error, reload, updatedAt } = useResource<DealerQueue>('/dealer/queue', '/ws/dealer')
  const toast = useToast()
  // Kept until the save succeeds, so a retry cannot count the same delivery twice.
  const [submitToken, setSubmitToken] = useState(() => crypto.randomUUID())
  if (error === 'login') return <Navigate to="/supplier/login" replace />
  if (!data) return error ? <ErrorNote code={error} retry={reload} /> : <Loading />
  const { dealer, rows, smsEnabled } = data
  const done = async (message: string) => { toast(message); await reload() }
  const available = Math.max(0, dealer.received - dealer.offered - dealer.collected)
  const split = [{ key: 'collected', label: t('Collected', 'लिइएको'), value: dealer.collected }, { key: 'offered', label: t('Offered, awaiting pickup', 'लिन बाँकी'), value: dealer.offered },
    { key: 'free', label: t('Available', 'उपलब्ध'), value: available }]
  const today = new Date().toLocaleDateString(lang === 'ne' ? 'ne-NP' : 'en-GB', { timeZone: 'Asia/Kathmandu', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const pages = [{ to: '/supplier', label: t('Home', 'गृह'), icon: IconHome }, { to: '/supplier/queue', label: t('Queue', 'पालो'), icon: IconListNumbers, count: dealer.waiting },
    { to: '/supplier/messages', label: t('Messages', 'सन्देश'), icon: IconMessage }, { to: '/supplier/account', label: t('Account', 'खाता'), icon: IconUserCircle }]
  return <Dashboard label={t('Supplier', 'आपूर्तिकर्ता')} pages={pages} onLogout={async () => { await api('/dealer/logout', {}); toast(t('Logged out.', 'लगआउट भयो।'), 'info'); await reload() }}>
    {error && <ErrorNote code={error} retry={reload} />}
    {!smsEnabled && !data.demo && <p className="error-note">{t('SMS is not set up. Households will not receive their codes.', 'एसएमएस सेटअप छैन। घरपरिवारले कोड पाउने छैनन्।')}</p>}
    <Routes>
      <Route index element={<>
        <PageHeader title={dealer.name} lead={`${dealer.area} · ${today} · ${t('updated', 'अपडेट')} ${time(updatedAt)}`}>
          <div className="page-actions">
            <FormDialog label={t('Register walk-in', 'काउन्टरमा दर्ता')} className="button secondary">{close =>
              <ApiForm className="form-stack" fields={[{ name: 'name', label: t('Full name', 'पूरा नाम'), check: 'person' as const }, phoneField(t('Mobile number', 'मोबाइल नम्बर'))]} submit={t('Register', 'दर्ता गर्नुहोस्')}
                onSubmit={async v => { await api('/dealer/walkin', { ...v, language: lang }); close(); await done(t('Household registered.', 'घरपरिवार दर्ता भयो।')) }} />}</FormDialog>
            <FormDialog label={t('Add stock', 'स्टक थप्नुहोस्')} className="button primary">{close =>
              <ApiForm className="form-stack" fields={[{ name: 'quantity', label: t('Cylinders received', 'प्राप्त सिलिन्डर'), type: 'number', inputMode: 'numeric', min: 1, max: 500 }]} submit={t('Add stock', 'स्टक थप्नुहोस्')}
                onSubmit={async v => { await api('/dealer/stock', { ...v, submitToken }); setSubmitToken(crypto.randomUUID()); close(); await done(t('Stock added.', 'स्टक थपियो।')) }} />}</FormDialog>
          </div>
        </PageHeader>
        <div className="dash dealer-dash">
          <div className="dash-col">
            <section className="card stock-card">
              <h2>{t('Cylinders available now', 'अहिले उपलब्ध सिलिन्डर')}</h2>
              <p className="stock-big"><strong>{num(available)}</strong> <span>{t(`of ${num(dealer.received)} received`, `प्राप्त ${num(dealer.received)} मध्ये`)}</span></p>
              <div className="stock-bar" aria-hidden="true">{split.map(x => x.value > 0 && <span key={x.key} className={x.key} style={{ flexGrow: x.value }} />)}</div>
              <ul className="stock-legend">{split.map(x => <li key={x.key}><i className={x.key} aria-hidden="true" />{x.label}<strong>{num(x.value)}</strong></li>)}</ul>
              <dl className="stock-foot"><div><dt>{t('Waiting', 'प्रतीक्षामा')}</dt><dd>{num(dealer.waiting)}</dd></div><div><dt>{t('Expired', 'म्याद सकिएको')}</dt><dd>{num(data.expired)}</dd></div></dl>
            </section>
            <section className="card verify-card"><h2>{t('Verify pickup', 'पिकअप प्रमाणित गर्नुहोस्')}</h2>
              <ApiForm className="form-stack" fields={[{ name: 'code', label: t('Pickup code', 'पिकअप कोड'), type: 'code' }]} submit={t('Verify pickup', 'पिकअप प्रमाणित गर्नुहोस्')}
                onSubmit={async v => { await api('/dealer/verify', v); await done(t('Pickup verified.', 'पिकअप प्रमाणित भयो।')) }} />
            </section>
          </div>
          <Queue rows={rows} />
        </div>
        <History part="stock" data={data} reload={reload} />
      </>} />
      <Route path="queue" element={<>
        <PageHeader title={t('Queue', 'पालो')} lead={t('Everyone in line at your shop, in the order they joined.', 'तपाईंको पसलमा पालो पर्खिरहेका सबै, दर्ता भएको क्रमअनुसार।')} />
        <StatGrid items={[{ label: t('Waiting', 'प्रतीक्षामा'), value: rows.filter(r => r.status === 'WAITING').length, tone: 'alert' }, { label: t('Ready for pickup', 'लिन तयार'), value: rows.filter(r => r.status === 'OFFERED').length },
          { label: t('Collected', 'लिइसकेको'), value: rows.filter(r => r.status === 'COLLECTED').length, tone: 'good' }, { label: t('Expired', 'म्याद सकिएको'), value: rows.filter(r => r.status === 'EXPIRED').length }]} />
        <Queue rows={rows} />
      </>} />
      <Route path="messages" element={<History part="messages" data={data} reload={reload} />} />
      <Route path="account" element={<>
        <PageHeader title={t('Account', 'खाता')} lead={t('Your dealer profile, shop location and password.', 'तपाईंको विक्रेता विवरण, पसलको स्थान र पासवर्ड।')} />
        <section className="card profile">
          <div className="profile-head"><Avatar name={dealer.name} size="big" />
            <div><h2>{dealer.name}</h2><p className="muted">{dealer.area}</p></div><Badge tone="done">{t('Approved', 'स्वीकृत')}</Badge></div>
          <dl className="profile-list">
            <div><dt>{t('Shop name', 'पसलको नाम')}</dt><dd>{dealer.name}</dd></div>
            <div><dt>{t('Area', 'क्षेत्र')}</dt><dd>{dealer.area}</dd></div>
            <div><dt>{t('Mobile number', 'मोबाइल नम्बर')}</dt><dd>{data.phone}</dd></div>
            <div><dt>{t('Cylinders received', 'प्राप्त सिलिन्डर')}</dt><dd>{num(dealer.received)}</dd></div>
          </dl>
        </section>
        <div className="card-grid">
          <section className="card"><h2>{t('Shop location', 'पसलको स्थान')}</h2>
            <ApiForm className="form-stack" fields={[]} submit={t('Save location', 'स्थान सुरक्षित गर्नुहोस्')}
              onSubmit={async v => { await api('/dealer/location', v); await done(t('Location saved.', 'स्थान सुरक्षित भयो।')); return false }}><LocationFields area={areaOf(dealer.area)?.en} /></ApiForm>
          </section>
          <History part="account" data={data} reload={reload} />
        </div>
      </>} />
      <Route path="*" element={<Navigate to="/supplier" replace />} />
    </Routes>
  </Dashboard>
}
