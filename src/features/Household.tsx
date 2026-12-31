import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Info, Users } from 'lucide-react'
import type { Dealer, RequestView, Status } from '../../shared/types'
import { ApiForm } from '../components/ApiForm'
import { Center, ConfirmButton, EmptyState, ErrorNote, Loading, PageHeader, StatusBadge } from '../components/ui'
import { DragSheet } from '../components/DragSheet'
import { api, useResource } from '../lib/api'
import { phoneField } from '../lib/fields'
import { useLang } from '../lib/i18n'
import { useToast } from '../lib/toast'

function useOtp() {
  const { t } = useLang()
  const toast = useToast()
  const [sent, setSent] = useState<{ demoCode?: string }>()
  return {
    sent,
    fields: sent ? [{ name: 'otp', label: t('6-digit verification code', '६ अङ्कको प्रमाणीकरण कोड'), inputMode: 'numeric' as const, autoComplete: 'one-time-code', maxLength: 6 }] : [],
    note: sent?.demoCode && <p className="notice" role="status"><Info size={18} aria-hidden="true" />
      <span>{t('Simulated SMS. Your code is', 'नक्कली SMS। तपाईंको कोड')} <strong className="demo-code">{sent.demoCode}</strong></span></p>,
    send: async (phone: string) => {
      const result = await api<{ demoCode?: string }>('/otp', { phone })
      setSent(result)
      toast(result.demoCode ? t('Simulated code ready below.', 'नक्कली कोड तल तयार छ।') : t('Code sent by SMS.', 'कोड SMS मा पठाइयो।'), result.demoCode ? 'info' : 'success')
      return false
    },
    reset: () => setSent(undefined),
    resend: sent && <button type="button" className="text-link" onClick={() => setSent(undefined)}>{t('Get a new code', 'नयाँ कोड लिनुहोस्')}</button>,
  }
}

export function Track() {
  const { t } = useLang()
  const toast = useToast()
  const navigate = useNavigate()
  const otp = useOtp()
  return <Center>
    <PageHeader title={t('Track my queue', 'मेरो पालो खोज्नुहोस्')} />
    <ApiForm submit={otp.sent ? t('Verify', 'प्रमाणित गर्नुहोस्') : t('Send code', 'कोड पठाउनुहोस्')}
      fields={[phoneField(t('Mobile number', 'मोबाइल नम्बर')), ...otp.fields]}
      onSubmit={async values => {
        if (!values.otp) return otp.send(values.phone)
        const { token } = await api<{ token: string }>('/track', values)
        localStorage.setItem('request', token)
        toast(t('Verified. Here is your queue.', 'प्रमाणित भयो। यो तपाईंको पालो हो।'))
        navigate(`/request/${token}`)
      }}>{otp.note}{otp.resend}</ApiForm>
  </Center>
}

export function Join() {
  const otp = useOtp()
  const { t, lang, num } = useLang()
  const navigate = useNavigate()
  const toast = useToast()
  const { data: dealers, error, reload } = useResource<Dealer[]>('/dealers')
  const last = localStorage.getItem('request')
  return <DragSheet>
    <PageHeader title={t('Join a gas queue', 'ग्यासको पालो लिनुहोस्')} />
    {last && <p className="notice"><Users size={18} aria-hidden="true" /><Link className="text-link" to={`/request/${last}`}>{t('View my request', 'मेरो पालो हेर्नुहोस्')}</Link></p>}
    {!dealers ? (error ? <ErrorNote code={error} retry={reload} /> : <Loading />)
      : dealers.length === 0 ? <EmptyState>{t('No dealers are available yet.', 'अहिले कुनै विक्रेता उपलब्ध छैन।')}</EmptyState> :
      <ApiForm submit={otp.sent ? t('Join queue', 'पालो लिनुहोस्') : t('Send code', 'कोड पठाउनुहोस्')}
        fields={[{ name: 'name', label: t('Full name', 'पूरा नाम'), autoComplete: 'name', check: 'person' }, phoneField(t('Mobile number', 'मोबाइल नम्बर')), ...otp.fields]}
        onSubmit={async values => {
          if (!values.otp) return otp.send(values.phone)
          const { token } = await api<{ token: string }>('/join', { ...values, language: lang }).catch((e: Error) => {
            // The code is used up by now, so go back to the first step.
            if (/^(cooldown|limit|duplicate|device|noshow)/.test(e.message)) otp.reset()
            throw e
          })
          toast(t('You are in the queue.', 'तपाईं पालोमा हुनुहुन्छ।'))
          localStorage.setItem('request', token)
          navigate(`/request/${token}`)
        }}>
        {otp.note}{otp.resend}
        <label className="field"><span className="field-label">{t('Gas dealer', 'ग्यास विक्रेता')}</span>
          <span className="input-box select-box"><select name="dealerId">{dealers.map(d => <option key={d.id} value={d.id}>{d.name}, {d.area} · {num(d.waiting)} {t('waiting', 'प्रतीक्षामा')}</option>)}</select></span>
        </label>
      </ApiForm>}
  </DragSheet>
}

/** Time left, in words. */
function useCountdown(until: number) {
  const { t, num } = useLang()
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(timer) }, [])
  const minutes = Math.floor((until - now) / 60_000)
  if (minutes <= 0) return t('Time is up', 'समय सकियो')
  const [h, m] = [Math.floor(minutes / 60), minutes % 60]
  return `${h ? `${num(h)} ${t('h', 'घण्टा')} ` : ''}${num(m)} ${t('min left', 'मिनेट बाँकी')}`
}

function Deadline({ r }: { r: RequestView & { expiresAt: number } }) {
  const { t, date } = useLang()
  const left = useCountdown(r.expiresAt)
  return <p className="ticket-detail">{t('Collect by', 'लिने म्याद')}: <strong>{date(r.expiresAt)}</strong> <span className="badge wait">{left}</span></p>
}

export function RequestStatus() {
  const { token } = useParams()
  const { t, num, date, problem } = useLang()
  const toast = useToast()
  const [now] = useState(Date.now)
  const { data: r, error, reload } = useResource<RequestView>(`/requests/${token}`, `/ws/request/${token}`)
  const previous = useRef<Status>(undefined)
  useEffect(() => {
    if (previous.current === 'WAITING' && r?.status === 'OFFERED') toast(t('Your cylinder is ready.', 'तपाईंको सिलिन्डर तयार छ।'), 'success', 'ready')
    previous.current = r?.status
  }, [r?.status, t, toast])
  if (!r) return error
    ? <><ErrorNote code={error} retry={error === 'missing' ? undefined : reload} /><p><Link className="text-link" to="/track">{t('Find my queue by phone number', 'फोन नम्बरबाट मेरो पालो खोज्नुहोस्')}</Link></p></>
    : <Loading />
  const ended = r.status === 'COLLECTED' || r.status === 'EXPIRED' || r.status === 'CANCELLED'
  const waitUntil = r.joinAfter && r.joinAfter > now ? r.joinAfter : null
  const closing = { COLLECTED: t('You collected your cylinder. Thank you.', 'तपाईंले सिलिन्डर लिनुभयो। धन्यवाद।'),
    EXPIRED: t('Your pickup time ended and the cylinder went to the next household. You can join the queue again.', 'सिलिन्डर लिने समय सकियो र सिलिन्डर अर्को घरपरिवारलाई गयो। तपाईं फेरि पालोमा बस्न सक्नुहुन्छ।'),
    CANCELLED: t('You cancelled this request. You can join the queue again.', 'तपाईंले यो अनुरोध रद्द गर्नुभयो। तपाईं फेरि पालोमा बस्न सक्नुहुन्छ।') }
  return <section className="ticket narrow center-page" aria-live="polite">
    <StatusBadge status={r.status} />
    <h1>{r.dealerName}</h1>
    {r.status === 'WAITING' && <>
      <p className="ticket-detail">{t('Queue position', 'पालो नम्बर')}</p>
      <p><strong className="position">#{num(r.position ?? 0)}</strong></p>
      <p className="ticket-detail">{t('People ahead of you', 'तपाईंभन्दा अगाडि रहेका')}: <strong>{num(Math.max(0, (r.position ?? 1) - 1))}</strong></p>
    </>}
    {r.status === 'OFFERED' && r.code && r.expiresAt && <>
      <p className="ticket-detail">{t('Show this code to the dealer.', 'यो कोड विक्रेतालाई देखाउनुहोस्।')}</p>
      <div className="code-strip"><span className="code-label">{t('Pickup code', 'पिकअप कोड')}</span><strong className="pickup-code">{r.code}</strong></div>
      <Deadline r={{ ...r, expiresAt: r.expiresAt }} />
    </>}
    {ended && <p className="ticket-detail">{closing[r.status as keyof typeof closing]}</p>}
    {ended && waitUntil && <p className="notice">{t('You can join again after', 'फेरि पालो लिन सकिने समय')}: <strong>{date(waitUntil)}</strong></p>}
    <div className="request-actions">
      {r.status === 'WAITING' && <ConfirmButton label={t('Cancel request', 'अनुरोध रद्द गर्नुहोस्')} title={t('Cancel your place?', 'पालो रद्द गर्ने?')} question={t('You will lose your position in the queue.', 'तपाईंको पालो नम्बर हट्नेछ।')} dismiss={t('Keep my place', 'पालो राख्नुहोस्')}
        onConfirm={async () => {
          await api(`/requests/${token}/cancel`, {}).then(() => toast(t('Request cancelled.', 'अनुरोध रद्द भयो।')), (e: Error) => toast(problem(e.message), 'error'))
          await reload()
        }} />}
      {ended && !waitUntil && <Link className="button primary small" to="/">{t('Join the queue again', 'फेरि पालो लिनुहोस्')}</Link>}
      <Link className="button secondary small" to="/track">{t('Track another number', 'अर्को नम्बर खोज्नुहोस्')}</Link>
    </div>
    <details className="report"><summary>{t('Report a problem', 'समस्या बताउनुहोस्')}</summary>
      <ApiForm className="form-stack" fields={[{ name: 'message', label: t('What happened? (at least 10 characters)', 'के भयो? (कम्तीमा १० अक्षर)') }]} submit={t('Send', 'पठाउनुहोस्')}
        onSubmit={async v => { await api(`/requests/${token}/complaint`, v); toast(t('Complaint sent.', 'गुनासो पठाइयो।')) }} />
    </details>
  </section>
}
