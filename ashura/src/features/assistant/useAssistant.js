import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useI18n } from '../../i18n/index.jsx'
import { askAgent, getHistory } from '../../services/agent.js'
import { speak, prefetch, stopSpeaking, Recognition } from './speech.js'
import { useFaceAnimation, createFaceState } from './useFaceAnimation.js'

// التشكيل للصوت فقط، وما نعرضه بالمحادثة
const strip = (s) => s.replace(/[\u064B-\u0652\u0670]/g, '')

export function useAssistant() {
  const { lang, t } = useI18n()
  const client = useQueryClient()
  const [msgs, setMsgs] = useState([{ k: 'greet' }])
  const [phase, setPhase] = useState('idle') // idle | listening | thinking | speaking
  const [inCall, setInCall] = useState(false)
  const [caption, setCaption] = useState('')
  const [notice, setNotice] = useState('')
  const [muted, setMuted] = useState(false)
  const [voiceOn, setVoiceOn] = useState(true)
  const waveRef = useRef(null)
  const r = useRef({ ...createFaceState(), run: 0, call: false, voiceOn: true, session: String(Date.now()) + Math.random().toString(36).slice(2) }).current
  r.t = t; r.lang = lang
  useFaceAnimation(r, waveRef)

  const flash = (pose) => { r.pose = pose; clearTimeout(r.flashT); r.flashT = setTimeout(() => { r.pose = null }, 3500) }
  const go = (p) => {
    r.thinking = p === 'thinking'; r.speaking = p === 'speaking'; r.listening = p === 'listening'
    setPhase(p)
  }
  const halt = () => { r.run++; r.rec?.abort(); stopSpeaking(); go('idle') }

  const say = async (text, audioUrl) => {
    const run = r.run
    if (r.voiceOn) {
      go('thinking') // لحد ما يبدي الصوت فعلياً. الوجه والنص يظهرون وقت بدايته
      const started = () => { if (run === r.run) { go('speaking'); setCaption(strip(text)) } }
      const ok = await speak(text, r.t('vl'), audioUrl, () => run === r.run, (on) => setNotice(on ? 'voiceLoading' : ''), started)
      if (run !== r.run) return
      if (!ok) { setNotice('noVoice'); setCaption(strip(text)) }
    } else setCaption(strip(text))
    r.call ? listen() : go('idle')
  }

  const ask = async (text, spoken = false) => {
    halt()
    const run = r.run
    setNotice(''); setMsgs((m) => [...m, { text, user: true }]); go('thinking')
    try {
      const { reply, audioUrl, changed } = await askAgent({ lang: r.lang, text, sessionId: r.session, demoReply: r.t('demoReply'), voice: spoken })
      if (run !== r.run) return
      setMsgs((m) => [...m, { text: strip(reply) }])
      if (changed) client.invalidateQueries({ queryKey: ['overview'] }) // فقط إذا الـ agent غيّر شي بالحساب
      if (spoken) await say(reply, audioUrl)
      else r.call ? listen() : go('idle')
    } catch (e) {
      if (run !== r.run) return
      const busy = e.message === '503'
      flash(busy ? 'nervous' : 'sad'); setNotice(busy ? 'eBusy' : 'eServer'); r.call ? endCall() : go('idle')
    }
  }

  const listen = () => {
    if (!Recognition) { setNotice('noStt'); return endCall(true) }
    if (r.muted) return go('idle')
    const run = r.run
    const rec = (r.rec = new Recognition())
    let final = '', failed = ''
    rec.lang = r.t('vl'); rec.interimResults = true
    rec.onresult = (e) => {
      const text = Array.from(e.results, (x) => x[0].transcript).join('')
      setCaption(text)
      if (e.results[e.results.length - 1].isFinal) final = text
    }
    rec.onerror = (e) => { if (e.error !== 'no-speech') failed = e.error }
    rec.onend = () => {
      if (run !== r.run || !r.call) return
      if (failed) { setNotice(failed === 'not-allowed' ? 'noMic' : 'eServer'); endCall(true) }
      else if (final) ask(final, true)
      else listen()
    }
    rec.start(); go('listening')
  }

  function endCall(keepNotice) {
    r.call = false; r.muted = false; setMuted(false); setInCall(false); setCaption(''); halt()
    if (keepNotice !== true) setNotice('')
  }
  const greeting = () => r.t('greet').replace('{name}', r.name ?? '')
  const warmUp = () => prefetch(greeting(), r.t('vl'))
  const startCall = () => {
    if (r.call) return
    halt(); r.call = true; setInCall(true); setNotice('')
    const hello = greeting()
    say(hello)
  }
  const toggleVoice = () => { r.voiceOn = !r.voiceOn; setVoiceOn(r.voiceOn); if (!r.voiceOn) stopSpeaking() }
  const toggleMic = () => {
    r.muted = !r.muted; setMuted(r.muted)
    if (r.muted && r.listening) { r.rec.onend = null; r.rec.abort(); go('idle') }
    else if (!r.muted && r.call && !r.listening && !r.thinking && !r.speaking) listen()
  }

  // تغيير اللغة ينهي المكالمة فقط. المحادثة تبقى لأنها محفوظة بالحساب
  useEffect(() => { endCall() }, [lang])
  useEffect(() => {
    let on = true
    getHistory().then((rows) => {
      if (!on || !rows?.length) return
      const old = rows.flatMap((x) => [x.user && { text: x.user, user: true }, x.reply && { text: x.reply }]).filter(Boolean)
      setMsgs((m) => [{ k: 'greet' }, ...old, ...m.filter((x) => !x.k)])
    }).catch(() => {})
    return () => { on = false }
  }, [])
  useEffect(() => () => { r.call = false; halt() }, [])

  return { warmUp, muted, toggleMic, msgs, phase, inCall, caption, notice, voiceOn, ask, startCall, endCall, toggleVoice, waveRef, setName: (n) => { r.name = n } }
}
