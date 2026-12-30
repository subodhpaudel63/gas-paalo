import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { Admin } from './features/Admin'
import { Board } from './features/Board'
import { DealerPage } from './features/Dealer'
import { Join, RequestStatus, Track } from './features/Household'
import { useLang } from './lib/i18n'

export default function App() {
  const { t, toggle } = useLang()
  return <div className="app-shell">
    <header className="site-header"><div className="frame header-inner">
      <NavLink to="/" className="brand"><img src="/favicon.svg" alt="" width="35" height="42" /><span>Gas Paalo</span></NavLink>
      <nav className="primary-nav">
        <NavLink to="/" end>{t('Household', 'घरपरिवार')}</NavLink>
        <NavLink to="/track">{t('Track', 'पालो खोज्नुहोस्')}</NavLink>
        <NavLink to="/dealer">{t('Dealer', 'विक्रेता')}</NavLink>
        <NavLink to="/board">{t('Public board', 'सार्वजनिक विवरण')}</NavLink>
      </nav>
      <div className="header-tools"><button className="language-button" onClick={toggle}>{t('नेपाली', 'English')}</button></div>
    </div></header>
    <main className="workspace-main"><div className="workspace">
      <Routes>
        <Route path="/" element={<Join />} />
        <Route path="/request/:token" element={<RequestStatus />} />
        <Route path="/track" element={<Track />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/dealer" element={<DealerPage />} />
        <Route path="/board" element={<Board />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div></main>
  </div>
}
