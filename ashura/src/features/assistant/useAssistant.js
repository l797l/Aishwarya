import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useI18n } from '../../i18n/index.jsx'
import { askAgent } from '../../services/agent.js'
import { speak, stopSpeaking, Recognition } from './speech.js'
import { useFaceAnimation, createFaceState } from './useFaceAnimation.js'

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
      go('speaking')
      const ok = await speak(text, r.t('vl'), audioUrl, () => run === r.run, (on) => setNotice(on ? 'voiceLoading' : ''))
      if (run !== r.run) return
      if (!ok) setNotice('noVoice')
    }
    r.call ? listen() : go('idle')
  }

  const ask = async (text, spoken = false) => {
    halt()
    const run = r.run
    setNotice(''); setMsgs((m) => [...m, { text, user: true }]); go('thinking')
    try {
      const { reply, audioUrl } = await askAgent({ lang: r.lang, text, sessionId: r.session, demoReply: r.t('demoReply') })
      if (run !== r.run) return
      setMsgs((m) => [...m, { text: reply }]); setCaption(reply)
      client.invalidateQueries({ queryKey: ['overview'] }) // الـ agent ممكن غيّر بيانات الحساب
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
  const startCall = () => {
    if (r.call) return
    halt(); r.call = true; setInCall(true); setNotice('')
    const hello = r.t('greet').replace('{name}', r.name ?? '')
    setCaption(hello); say(hello)
  }
  const toggleVoice = () => { r.voiceOn = !r.voiceOn; setVoiceOn(r.voiceOn); if (!r.voiceOn) stopSpeaking() }
  const toggleMic = () => {
    r.muted = !r.muted; setMuted(r.muted)
    if (r.muted && r.listening) { r.rec.onend = null; r.rec.abort(); go('idle') }
    else if (!r.muted && r.call && !r.listening && !r.thinking && !r.speaking) listen()
  }

  useEffect(() => { endCall(); setMsgs([{ k: 'greet' }]) }, [lang])
  useEffect(() => () => { r.call = false; halt() }, [])

  return { muted, toggleMic, msgs, phase, inCall, caption, notice, voiceOn, ask, startCall, endCall, toggleVoice, waveRef, setName: (n) => { r.name = n } }
}
