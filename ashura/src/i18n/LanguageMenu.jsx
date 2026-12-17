import { useEffect, useRef, useState } from 'react'
import { Globe, ChevronDown, Check } from 'lucide-react'
import { useI18n, LANGS } from './index.jsx'

export default function LanguageMenu() {
  const { lang, setLang } = useI18n()
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  useEffect(() => {
    const close = (e) => { if (e.key === 'Escape' || (e.type === 'pointerdown' && !box.current.contains(e.target))) setOpen(false) }
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', close)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close) }
  }, [])
  return (
    <div className="lang" ref={box}>
      <button className="pill" aria-expanded={open} onClick={() => setOpen(!open)}><Globe size={15} />{LANGS[lang]}<ChevronDown size={14} /></button>
      {open && <div className="lang-list">
        {Object.entries(LANGS).map(([k, n]) => (
          <button key={k} lang={k} aria-pressed={k === lang} onClick={() => { setLang(k); setOpen(false) }}>
            <i>{k.toUpperCase()}</i><span>{n}</span>{k === lang && <Check size={15} />}
          </button>
        ))}
      </div>}
    </div>
  )
}
