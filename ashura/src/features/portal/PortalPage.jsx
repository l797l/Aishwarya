import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n/index.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import LanguageMenu from '../../i18n/LanguageMenu.jsx'
import { getOverview } from '../../services/portal.js'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import Skeleton from 'react-loading-skeleton'
import { LogOut, Moon, Sun } from 'lucide-react'
import { initials } from '../../utils.js'
import Logo from '../../components/Logo.jsx'
import PortalSkeleton from './PortalSkeleton.jsx'
import Views from './Views.jsx'
import Assistant from '../assistant/Assistant.jsx'
import { useAssistant } from '../assistant/useAssistant.js'

export default function PortalPage() {
  const { t, lang } = useI18n()
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light')
  const { data, isError, refetch } = useQuery({ queryKey: ['overview', lang], queryFn: () => getOverview(lang), placeholderData: keepPreviousData })
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('theme', theme) }, [theme])
  const { logout, user } = useAuth()
  const [view, setView] = useState(0)
  const [tab, setTab] = useState('chat')
  const aside = useRef(null)
  const a = useAssistant()

  const openAssistant = (k) => {
    setTab(k)
    aside.current.scrollIntoView({ behavior: 'smooth' })
    if (k === 'voice') a.startCall()
  }

  return (
    <>
      <header>
        <Logo />
        <nav>{['n1','n2','n3','n4'].map((k, i) => (
          <button key={k} className={view === i ? 'on' : ''} onClick={() => { setView(i); scrollTo({ top: 0, behavior: 'smooth' }) }}>{t(k)}</button>
        ))}</nav>
        <div className="hr">{user && <span className="chip" title={user.email}><span className="ini">{initials(user.name)}</span><span>{user.name}</span></span>}<LanguageMenu /><button className="pill" aria-label={t('theme')} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}</button><button className="pill" onClick={logout} aria-label={t('logout')}><LogOut size={16} /></button></div>
      </header>
      <main>
        <div className="top">
          <div><h1>{t('welcome')}</h1><p className="sub">{t('sub')}</p></div>
          {!data ? <Skeleton width={130} /> : <span className="tag">{t('accNo')} {data.account.number}</span>}
        </div>
        <div className="grid">
          <div className="col">
          {data?.isFallback && <div className="notice wide" role="status">{t('fallback')} <button onClick={() => refetch()}>{t('retry')}</button></div>}
          {data ? <Views user={user} t={t} lang={lang} data={data} view={view} go={setView} openAssistant={openAssistant} />
            : isError ? <section className="card"><p>{t('eServer')}</p><button className="bp" onClick={() => refetch()}>{t('retry')}</button></section>
            : <PortalSkeleton label={t('loading')} />}
          </div>
          <Assistant name={user.name ?? user.email.split('@')[0]} t={t} tab={tab} setTab={setTab} a={a} asideRef={aside} />
        </div>
        <footer><span>{t('copy')}</span><span>{t('help')} · {t('priv')} · {t('terms')}</span></footer>
      </main>
    </>
  )
}
