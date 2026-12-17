import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX, SendHorizontal, Phone, PhoneOff, Mic, MicOff } from 'lucide-react'
import Face from './Face.jsx'

const STATUS = { idle: 'on', listening: 'ls', thinking: 'think', speaking: 'sp' }

export default function Assistant({ t, tab, setTab, a, name, asideRef }) {
  const [text, setText] = useState('')
  const list = useRef(null)
  const busy = a.phase === 'thinking'
  a.setName(name)
  useEffect(() => { list.current.scrollTop = list.current.scrollHeight }, [a.msgs, busy])
  const submit = (e) => { e.preventDefault(); const v = text.trim(); if (v && !busy) { a.ask(v); setText('') } }
  const status = t(a.muted && a.phase === 'idle' ? 'muted' : STATUS[a.phase])

  return (
    <aside ref={asideRef}><div className="card">
      <div className="ah">
        <Face className="av" /><div style={{ flex: 1 }}><b>{t('asst')}</b><div className="mut" aria-live="polite">{status}</div></div>
        {tab === 'chat' && <button className="icon" title={t('voiceOn')} aria-label={t('voiceOn')} aria-pressed={a.voiceOn} onClick={a.toggleVoice}>{a.voiceOn ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>}
      </div>
      <div className="tabs">{['chat','voice'].map((k) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t(k)}</button>)}</div>

      <div className={'pane' + (tab === 'chat' ? ' on' : '')}>
        <div className="msgs" ref={list}>
          {a.msgs.map((m, i) => <div key={i} dir="auto" className={'m' + (m.user ? ' u' : '')}>{m.k ? t(m.k).replace('{name}', name) : m.text}</div>)}
          {busy && <div className="m typing" aria-label={t('think')}><i /><i /><i /></div>}
        </div>
        <form className="inp" onSubmit={submit}><input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('ph')} autoComplete="off" /><button disabled={busy} aria-label="send"><SendHorizontal size={17} /></button></form>
      </div>

      <div className={'pane' + (tab === 'voice' ? ' on' : '')}>
        <div className="vc">
          <span className="mood">{busy ? t('m_thinking') : status}</span>
          <div className="stage"><Face style={{ position: 'absolute', inset: 14 }} /></div>
          <div className="wave" ref={a.waveRef}>{Array.from({ length: 22 }, (_, i) => <i key={i} />)}</div>
        </div>
        <div className="cap" dir="auto">{a.caption}</div>
        <div className="ctl">
          {a.inCall ? <>
            <button aria-pressed={a.muted} onClick={a.toggleMic}><b>{a.muted ? <MicOff size={20} /> : <Mic size={20} />}</b><span>{t(a.muted ? 'micOn' : 'micOff')}</span></button>
            <button className="end" onClick={() => a.endCall()}><b><PhoneOff size={22} /></b><span>{t('endc')}</span></button>
            <button aria-pressed={!a.voiceOn} onClick={a.toggleVoice}><b>{a.voiceOn ? <Volume2 size={20} /> : <VolumeX size={20} />}</b><span>{t('speaker')}</span></button>
          </> : <button className="call" onClick={a.startCall}><b><Phone size={22} /></b><span>{t('start')}</span></button>}
        </div>
      </div>
      {a.notice && <div className="notice" role="alert">{t(a.notice)}</div>}
    </div></aside>
  )
}
