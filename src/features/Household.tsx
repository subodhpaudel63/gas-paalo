import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Dealer, RequestView } from '../../shared/types'
import { ApiForm } from '../components/ApiForm'
import { api, useResource } from '../lib/api'
import { useLang } from '../lib/i18n'

function useOtp() {
  const { t } = useLang()
  const [sent, setSent] = useState<{ demoCode?: string }>()
  return {
    sent,
    fields: sent ? [{ name: 'otp', label: t('6-digit verification code', '६ अङ्कको प्रमाणीकरण कोड') }] : [],
    note: sent && <p role="status">{sent.demoCode ? `${t('Simulated SMS. Your code is', 'नक्कली SMS। तपाईंको कोड')} ${sent.demoCode}` : t('Code sent by SMS.', 'कोड SMS मा पठाइयो।')}</p>,
    send: async (phone: string) => { setSent(await api('/otp', { phone })); return false },
    resend: sent && <button type="button" className="text-link" onClick={() => setSent(undefined)}>{t('Get a new code', 'नयाँ कोड लिनुहोस्')}</button>,
  }
}

export function Track() {
  const { t } = useLang()
  const navigate = useNavigate()
  const otp = useOtp()
  return <>
    <h1>{t('Track my queue', 'मेरो पालो खोज्नुहोस्')}</h1>
    <ApiForm submit={otp.sent ? t('Verify', 'प्रमाणित गर्नुहोस्') : t('Send code', 'कोड पठाउनुहोस्')}
      fields={[{ name: 'phone', label: t('Mobile number', 'मोबाइल नम्बर'), type: 'tel' }, ...otp.fields]}
      onSubmit={async values => {
        if (!values.otp) return otp.send(values.phone)
        const { token } = await api<{ token: string }>('/track', values)
        localStorage.setItem('request', token)
        navigate(`/request/${token}`)
      }}>{otp.note}{otp.resend}</ApiForm>
  </>
}

export function Join() {
  const otp = useOtp()
  const { t, lang } = useLang()
  const navigate = useNavigate()
  const { data: dealers = [] } = useResource<Dealer[]>('/dealers')
  const last = localStorage.getItem('request')
  return <>
    <h1>{t('Join a gas queue', 'ग्यासको पालो लिनुहोस्')}</h1>
    {last && <p><Link className="text-link" to={`/request/${last}`}>{t('View my request', 'मेरो पालो हेर्नुहोस्')}</Link></p>}
    {dealers.length === 0 ? <p className="lead">{t('No dealers are available yet.', 'अहिले कुनै विक्रेता उपलब्ध छैन।')}</p> :
      <ApiForm submit={otp.sent ? t('Join queue', 'पालो लिनुहोस्') : t('Send code', 'कोड पठाउनुहोस्')}
        fields={[{ name: 'name', label: t('Full name', 'पूरा नाम') }, { name: 'phone', label: t('Mobile number', 'मोबाइल नम्बर'), type: 'tel' }, ...otp.fields]}
        onSubmit={async values => {
          if (!values.otp) return otp.send(values.phone)
          const { token } = await api<{ token: string }>('/join', { ...values, language: lang })
          localStorage.setItem('request', token)
          navigate(`/request/${token}`)
        }}>
        {otp.note}{otp.resend}
        <label className="field">{t('Gas dealer', 'ग्यास विक्रेता')}
          <span className="input-box select-box"><select name="dealerId">{dealers.map(d => <option key={d.id} value={d.id}>{d.name}, {d.area}</option>)}</select></span>
        </label>
      </ApiForm>}
  </>
}

export function RequestStatus() {
  const { token } = useParams()
  const { t, status, date, problem } = useLang()
  const { data: r, error, reload } = useResource<RequestView>(`/requests/${token}`)
  const [failed, setFailed] = useState('')
  const [reported, setReported] = useState(false)
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(timer) }, [])
  if (!r) return <p role="status">{error ? problem(error) : t('Loading…', 'लोड हुँदैछ…')}</p>
  return <section className="ticket narrow" aria-live="polite">
    <h1>{status(r.status)}</h1>
    <p>{r.dealerName}</p>
    {r.position && <p>{t('Queue position', 'पालो नम्बर')}: <strong className="position">#{r.position}</strong> ({t('people ahead', 'अगाडि रहेका')}: {r.position - 1})</p>}
    {r.code && <><p>{t('Pickup code', 'पिकअप कोड')}: <strong className="pickup-code">{r.code}</strong></p><p>{t('Collect by', 'लिने म्याद')}: {date(r.expiresAt!)} ({Math.max(0, Math.ceil((r.expiresAt! - now) / 3_600_000))} {t('hours left or less', 'घण्टा वा कम बाँकी')})</p></>}
    {failed && <p className="error-text" role="alert">{problem(failed)}</p>}
    {r.status === 'WAITING' && <button className="button secondary" onClick={async () => {
      if (!confirm(t('Cancel your place in the queue?', 'पालो रद्द गर्ने?'))) return
      await api(`/requests/${token}/cancel`, {}).catch((e: Error) => setFailed(e.message))
      await reload()
    }}>{t('Cancel request', 'अनुरोध रद्द गर्नुहोस्')}</button>}
    <details><summary>{t('Report a problem', 'समस्या बताउनुहोस्')}</summary>
      {reported ? <p role="status">{t('Complaint sent.', 'गुनासो पठाइयो।')}</p> :
        <ApiForm fields={[{ name: 'message', label: t('What happened? (at least 10 characters)', 'के भयो? (कम्तीमा १० अक्षर)') }]} submit={t('Send', 'पठाउनुहोस्')}
          onSubmit={async v => { await api(`/requests/${token}/complaint`, v); setReported(true) }} />}
    </details>
    <p><Link className="text-link" to="/">{t('Back', 'फर्कनुहोस्')}</Link></p>
  </section>
}
