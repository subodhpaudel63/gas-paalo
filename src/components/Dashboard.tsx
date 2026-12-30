import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { IconLogout, type Icon } from '@tabler/icons-react'
import { useLang } from '../lib/i18n'

export interface DashPage { to: string; label: string; icon: Icon; count?: number }

/** Sidebar on wide screens, bottom tab bar on phones. Shared by admin and supplier. */
export function Dashboard({ label, pages, onNavigate, onLogout, children }: { label: string; pages: DashPage[]; onNavigate?: () => void; onLogout: () => unknown; children: ReactNode }) {
  const { t, num } = useLang()
  return <div className="admin-layout">
    <nav className="admin-nav" aria-label={label}>
      {pages.map(({ to, label, icon: Glyph, count = 0 }) => <NavLink key={to} to={to} end title={label} onClick={onNavigate}>
        <Glyph size={20} aria-hidden="true" /><span className="label">{label}</span>{count > 0 && <span className="count">{num(count)}</span>}</NavLink>)}
      <button type="button" className="sign-out" title={t('Log out', 'लगआउट')} onClick={() => void onLogout()}><IconLogout size={20} aria-hidden="true" /><span className="label">{t('Log out', 'लगआउट')}</span></button>
    </nav>
    <div className="admin-page">{children}</div>
  </div>
}
