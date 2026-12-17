import { useEffect, useRef, useState } from 'react'
import Face from './Face.jsx'

const STATUS = { idle: 'on', listening: 'ls', thinking: 'think', speaking: 'sp' }

export default function Assistant({ t, tab, setTab, a, name, asideRef }) {
  const [text, setText] = useState('')
  const list = useRef(null)
  const busy = a.phase === 'thinking'
  a.setName(name)
  useEffect(() => { list.current.scrollTop = list.current.scrollHeight }, [a.msgs, busy])
  const submit = (e) => { e.preventDefault(); const v = text.trim(); if (v && !busy) { a.ask(v); setText('') } }
  const status = t(STATUS[a.phase])

  return (
    <aside ref={asideRef}><div className="card">
      <div className="ah">
        <Face className="av" /><div style={{ flex: 1 }}><b>{t('asst')}</b><div className="mut" aria-live="polite">{status}</div></div>
        <button title={t('voiceOn')} aria-label={t('voiceOn')} aria-pressed={a.voiceOn} onClick={a.toggleVoice}>{a.voiceOn ? '🔊' : '🔇'}</button>
      </div>
      <div className="tabs">{['chat','voice'].map((k) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t(k)}</button>)}</div>

      <div className={'pane' + (tab === 'chat' ? ' on' : '')}>
        <div className="msgs" ref={list}>
          {a.msgs.map((m, i) => <div key={i} dir="auto" className={'m' + (m.user ? ' u' : '')}>{m.k ? t(m.k).replace('{name}', name) : m.text}</div>)}
          {busy && <div className="m typing" aria-label={t('think')}><i /><i /><i /></div>}
        </div>
        <form className="inp" onSubmit={submit}><input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('ph')} autoComplete="off" /><button disabled={busy}>➤</button></form>
      </div>

      <div className={'pane' + (tab === 'voice' ? ' on' : '')}>
        <div className="vc">
          <span className="mood">{busy ? t('m_thinking') : status}</span>
          <div className="stage"><Face style={{ position: 'absolute', inset: 14 }} /></div>
          <div className="wave" ref={a.waveRef}>{Array.from({ length: 22 }, (_, i) => <i key={i} />)}</div>
        </div>
        <div className="cap" dir="auto">{a.caption}</div>
        <div className="ctl">
          {a.inCall
            ? <button className="end" onClick={() => a.endCall()}><b>✕</b><span>{t('endc')}</span></button>
            : <button className="call" onClick={a.startCall}><b>📞</b><span>{t('start')}</span></button>}
        </div>
      </div>
      {a.notice && <div className="notice" role="alert">{t(a.notice)}</div>}
    </div></aside>
  )
}
