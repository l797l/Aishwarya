import { useEffect, useRef, useState } from 'react'
import Face from './Face.jsx'

export default function Assistant({ t, tab, setTab, a, asideRef }) {
  const [text, setText] = useState('')
  const list = useRef(null)
  useEffect(() => { list.current.scrollTop = list.current.scrollHeight }, [a.msgs])
  const submit = (e) => { e.preventDefault(); const v = text.trim(); if (v) { a.ask(v); setText('') } }
  const { call } = a

  return (
    <aside ref={asideRef}><div className="card">
      <div className="ah"><Face className="av" /><div style={{ flex: 1 }}><b>{t('asst')}</b><div className="mut">{t('on')}</div></div></div>
      <div className="tabs">{['chat','voice'].map((k) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t(k)}</button>)}</div>

      <div className={'pane' + (tab === 'chat' ? ' on' : '')}>
        <div className="msgs" ref={list}>{a.msgs.map((m, i) => <div key={i} className={'m' + (m.user ? ' u' : '')}>{m.k ? t(m.k) : m.text}</div>)}</div>
        <div className="chips">{['q1','q2','q3'].map((k) => <button key={k} onClick={() => a.ask(t(k))}>{t(k)}</button>)}</div>
        <form className="inp" onSubmit={submit}><input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('ph')} autoComplete="off" /><button>➤</button></form>
      </div>

      <div className={'pane' + (tab === 'voice' ? ' on' : '')}>
        <div className="vc">
          <span className="mood">{t('m_' + a.mood)}</span>
          <div className="stage"><Face style={{ position: 'absolute', inset: 14 }} /></div>
          <div className="wave" ref={a.waveRef}>{Array.from({ length: 22 }, (_, i) => <i key={i} />)}</div>
          <div className="mut" style={{ color: '#b9d8cd' }}>{call.status && t(call.status)}</div>
        </div>
        <div className="cap">{t(call.cap)}</div>
        <div className="ctl">
          {!call.active && <button className="call" onClick={a.startCall}><b>📞</b><span>{t('start')}</span></button>}
          <button onClick={a.toggleMute}><b>{a.muted ? '🔇' : '🎤'}</b><span>{t('mute')}</span></button>
          {call.active && <button className="end" onClick={a.endCall}><b>✕</b><span>{t('endc')}</span></button>}
        </div>
        <div className="mut">{call.demo && t('demo')}</div>
      </div>
    </div></aside>
  )
}
