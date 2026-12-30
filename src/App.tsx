import { useEffect, useState } from 'react'
import { Languages, LayoutList, Search, Users, Volume2, VolumeX } from 'lucide-react'
import { IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand } from '@tabler/icons-react'
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Admin } from './features/Admin'
import { Board } from './features/Board'
import { DealerPage, SupplierAuth } from './features/Dealer'
import { Join, RequestStatus, Track } from './features/Household'
import { useLang } from './lib/i18n'
import { play, setSoundOn, soundOn } from './lib/sound'

export default function App() {
  const { t, lang, toggle } = useLang()
  const { pathname } = useLocation()
  const staff = /^\/(supplier|admin)/.test(pathname)
  const admin = pathname.startsWith('/admin')
  const dash = admin || (pathname.startsWith('/supplier') && !/login|register/.test(pathname))
  const [mini, setMini] = useState(false)
  const [sound, setSound] = useState(soundOn)
  // A new screen starts at the top, as a new page would.
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return <div className={`app-shell ${dash ? 'admin-shell' : ''} ${staff ? 'staff' : ''} ${mini ? 'mini' : ''}`}>
    <a className="skip-link" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus() }}>{t('Skip to content', 'सामग्रीमा जानुहोस्')}</a>
    <header className="site-header"><div className="frame header-inner">
      {dash && <button type="button" className="header-collapse" aria-expanded={!mini} aria-label={t('Toggle sidebar', 'साइडबार खोल्ने/बन्द गर्ने')} onClick={() => setMini(!mini)}>
        {mini ? <IconLayoutSidebarLeftExpand size={24} aria-hidden="true" /> : <IconLayoutSidebarLeftCollapse size={24} aria-hidden="true" />}</button>}
      <NavLink to="/" className="brand"><img src="/favicon.svg" alt="" width="35" height="42" /><span>Gas Paalo</span></NavLink>
      {!staff && <nav className="primary-nav" aria-label={t('Main', 'मुख्य')}>
        <NavLink to="/" end><Users size={18} aria-hidden="true" />{t('Household', 'घरपरिवार')}</NavLink>
        <NavLink to="/track"><Search size={18} aria-hidden="true" />{t('Track', 'पालो खोज्नुहोस्')}</NavLink>
        <NavLink to="/board"><LayoutList size={18} aria-hidden="true" />{t('Public board', 'सार्वजनिक विवरण')}</NavLink>
      </nav>}
      <div className="header-tools">
        {staff ? <Link className="text-link" to="/board">{t('Back to public page', 'सार्वजनिक पृष्ठमा फर्कनुहोस्')}</Link> : <>
          <Link className="button secondary small" to="/supplier/login">{t('Supplier login', 'आपूर्तिकर्ता लगइन')}</Link>
          <Link className="button primary small" to="/supplier/register">{t('Register as supplier', 'आपूर्तिकर्ता दर्ता')}</Link></>}<button type="button" className="sound-button" aria-pressed={sound} aria-label={t('Sound', 'आवाज')} title={sound ? t('Turn sound off', 'आवाज बन्द गर्नुहोस्') : t('Turn sound on', 'आवाज खोल्नुहोस्')}
        onClick={() => { setSoundOn(!sound); setSound(!sound); play('success') }}>{sound ? <Volume2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}</button><button type="button" className="language-button" lang={lang === 'en' ? 'ne' : 'en'} onClick={toggle}>
        <Languages size={18} aria-hidden="true" />{t('नेपाली', 'English')}</button></div>
    </div></header>
    <main id="main" tabIndex={-1} className="workspace-main"><div className="workspace">
      <Routes>
        <Route path="/" element={<Join />} />
        <Route path="/request/:token" element={<RequestStatus />} />
        <Route path="/track" element={<Track />} />
        <Route path="/admin/*" element={<Admin />} />
        <Route path="/supplier/*" element={<DealerPage />} />
        <Route path="/supplier/login" element={<SupplierAuth key="in" />} />
        <Route path="/supplier/register" element={<SupplierAuth key="up" signup />} />
        <Route path="/dealer" element={<Navigate to="/supplier" replace />} />
        <Route path="/board" element={<Board />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div></main>
  </div>
}
