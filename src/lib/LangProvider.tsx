import { useEffect, useState, type ReactNode } from 'react'
import type { Lang } from '../../shared/types'
import { LangContext } from './i18n'

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('lang') === 'en' ? 'en' : 'ne'))
  useEffect(() => { document.documentElement.lang = lang; localStorage.setItem('lang', lang) }, [lang])
  return <LangContext.Provider value={{ lang, toggle: () => setLang(lang === 'en' ? 'ne' : 'en') }}>{children}</LangContext.Provider>
}
