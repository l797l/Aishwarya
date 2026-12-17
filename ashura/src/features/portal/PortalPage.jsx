import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n/index.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import LanguageMenu from '../../i18n/LanguageMenu.jsx'
import { getOverview } from '../../services/portal.js'
import Views from './Views.jsx'
import Assistant from '../assistant/Assistant.jsx'
import { useAssistant } from '../assistant/useAssistant.js'

export default function PortalPage() {
  const { t, lang } = useI18n()
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light')
  const load = () => { setFailed(false); getOverview().then(setData, () => setFailed(true)) }
  useEffect(load, [])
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
        <div className="logo"><i>◠</i>ashura</div>
        <nav>{['n1','n2','n3','n4'].map((k, i) => (
          <button key={k} className={view === i ? 'on' : ''} onClick={() => { setView(i); scrollTo({ top: 0, behavior: 'smooth' }) }}>{t(k)}</button>
        ))}</nav>
        <div className="hr"><LanguageMenu /><button className="pill" aria-label={t('theme')} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? '☀️' : '🌙'}</button><button className="pill" onClick={logout}>{t('logout')}</button></div>
      </header>
      <main>
        <div className="top">
          <div><div className="eyebrow">{t('portal')}</div><h1>{t('welcome')}</h1><p className="sub">{t('sub')}</p></div>
          {data && <span className="tag">{t('accNo')} {data.account.number}</span>}
        </div>
        <div className="grid">
          {data ? <Views t={t} lang={lang} data={data} view={view} go={setView} openAssistant={openAssistant} />
            : <section className="card">{failed ? <><p>{t('eServer')}</p><button className="bp" onClick={load}>{t('retry')}</button></> : t('loading')}</section>}
          <Assistant name={user.name ?? user.email.split('@')[0]} t={t} tab={tab} setTab={setTab} a={a} asideRef={aside} />
        </div>
        <footer><span>{t('copy')}</span><span>{t('help')} · {t('priv')} · {t('terms')}</span></footer>
      </main>
    </>
  )
}
