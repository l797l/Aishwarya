import { createContext, useContext, useEffect, useState } from 'react'
import ar from './locales/ar.js'
import en from './locales/en.js'
import fr from './locales/fr.js'
import es from './locales/es.js'
import zh from './locales/zh.js'

const DICTS = { ar, en, fr, es, zh }
export const LANGS = { ar: 'العربية', en: 'English', fr: 'Français', es: 'Español', zh: '中文' }
const Ctx = createContext(null)
export const useI18n = () => useContext(Ctx)

export function I18nProvider({ children }) {
  const [lang, setLang] = useState(() => (DICTS[localStorage.getItem('lang')] ? localStorage.getItem('lang') : 'ar'))
  useEffect(() => {
    localStorage.setItem('lang', lang)
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])
  const t = (k) => DICTS[lang][k] ?? k
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>
}

