import { useEffect, useRef, useState } from 'react'
import { L } from '../i18n.js'
import { sendMessage } from '../services/api.js'

const MOODS = { happy:{smile:.75,brow:.2,worry:0,tilt:0,eye:1}, excited:{smile:1,brow:1,worry:0,tilt:-5,eye:1.2}, calm:{smile:.35,brow:-.1,worry:0,tilt:3,eye:.8}, concerned:{smile:.05,brow:.5,worry:1,tilt:7,eye:1}, serious:{smile:.1,brow:-.7,worry:-.7,tilt:0,eye:.85} }

export function useAssistant(lang) {
  const [mood, setMoodState] = useState('happy')
  const [msgs, setMsgs] = useState([{ k: 'g' }])
  const [call, setCall] = useState({ active: false, status: '', cap: 'cap', demo: false })
  const [muted, setMuted] = useState(false)
  const waveRef = useRef(null)
  const r = useRef({ lang, mood: 'happy', speaking: false, vol: 0, muted: false, token: 0, session: 0,
    S: { open:0, smile:.7, brow:.2, worry:0, tilt:0, eye:1, bob:0 } }).current
  r.T ??= { ...r.S }
  r.lang = lang
  const t = (k) => L[r.lang][k]

  const setMood = (m) => {
    Object.assign(r.T, MOODS[m])
    if (r.mood !== m) { r.mood = m; setMoodState(m) }
  }
  const speak = (text, silent) => {
    r.speaking = true
    const id = ++r.token
    const end = () => { if (id === r.token) r.speaking = false }
    if (!silent && window.speechSynthesis) {
      speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(text)
      u.lang = t('vl'); u.onend = end; u.onerror = end
      speechSynthesis.speak(u)
    }
    setTimeout(end, Math.max(1800, text.length * 75))
  }

  // حلقة تحريك الوجوه والموجة
  useEffect(() => {
    let raf, blink = 0, last = 0
    const loop = (ts) => {
      const d = ts / 1000, { S, T, speaking, vol } = r
      T.open = speaking ? .12 + .5 * Math.abs(Math.sin(d*11) * Math.sin(d*4.3+1)) : Math.min(.25, vol*2.2)
      T.bob = speaking ? Math.sin(d*9)*2 : Math.sin(d*1.6)*1.5
      for (const k in S) S[k] += (T[k]-S[k]) * (k === 'open' ? .4 : .12)
      if (!last || ts - last > 3200 + Math.random()*2500) { last = ts; blink = 1 }
      blink = Math.max(0, blink - .12)
      document.querySelectorAll('.face').forEach((f) => {
        const set = (sel, a, v) => f.querySelector(sel).setAttribute(a, v)
        const cy = 124 - S.smile*11, tc = cy + S.smile*30 + 2, bc = tc + S.open*58
        set('.mo', 'd', `M68 ${cy}Q100 ${tc} 132 ${cy}Q100 ${bc} 68 ${cy}Z`)
        f.querySelector('.mo').style.fillOpacity = Math.min(1, S.open*5)
        const by = 62 - S.brow*9, i = S.worry*7, o = S.worry*3
        set('.bl', 'd', `M56 ${by+o}L88 ${by-i}`)
        set('.br', 'd', `M144 ${by+o}L112 ${by-i}`)
        const ry = Math.max(.6, 10*S.eye*(1-blink))
        set('.el', 'ry', ry); set('.er', 'ry', ry)
        set('.g', 'transform', `translate(0 ${S.bob}) rotate(${S.tilt} 100 110)`)
      })
      waveRef.current?.childNodes.forEach((b, i) => {
        b.style.height = 4 + Math.min(22, speaking ? 14*Math.abs(Math.sin(d*8+i)) : vol*300*Math.abs(Math.sin(d*6+i*1.3))) + 'px'
      })
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  const stop = () => {
    r.session++; r.token++; r.speaking = false; r.vol = 0
    cancelAnimationFrame(r.raf); clearTimeout(r.timer)
    window.speechSynthesis?.cancel()
    r.stream?.getTracks().forEach((x) => x.stop())
    r.ac?.close()
    r.stream = r.ac = r.an = null
  }
  useEffect(() => stop, [])
  useEffect(() => { setMsgs([{ k: 'g' }]) }, [lang])

  const ask = async (text) => {
    setMsgs((m) => [...m, { text, user: true }])
    setMood('calm')
    const k = await sendMessage(text)
    setMsgs((m) => [...m, { text: t(k) }])
    setMood('happy'); speak(t(k), true)
  }

  const say = (k) => { setCall((c) => ({ ...c, cap: k })); setMood('happy'); speak(t(k)) }

  const startCall = async () => {
    if (call.active) return
    const session = ++r.session
    setCall({ active: true, status: 'conn', cap: 'cap', demo: false })
    let demo = false, stream, buf
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (session !== r.session) return stream.getTracks().forEach((x) => x.stop())
      r.stream = stream
      r.ac = new (window.AudioContext || window.webkitAudioContext)()
      r.an = r.ac.createAnalyser(); r.an.fftSize = 2048
      r.ac.createMediaStreamSource(stream).connect(r.an)
      buf = new Float32Array(2048)
    } catch {
      if (session !== r.session) return
      demo = true; setCall((c) => ({ ...c, demo: true }))
    }
    const t0 = performance.now()
    let base = demo ? { r:.05, p:190 } : { r:0, p:0 }, sm = { a:1, p:1 }, lastV = 0, heard = false
    const analyse = () => {
      const now = performance.now()
      let v = 0, p = 0
      if (demo) {
        const ph = Math.floor((now-t0)/2600) % 4
        v = [.05,.12,.02,.09][ph] * (.6 + .4*Math.sin(now/90)); p = [190,260,120,170][ph]
      } else if (!r.speaking && !r.muted) {
        r.an.getFloatTimeDomainData(buf)
        v = Math.sqrt(buf.reduce((s, x) => s + x*x, 0) / buf.length)
        if (v > .02) p = pitch(buf, r.ac.sampleRate)
      }
      r.vol = r.speaking ? 0 : v
      if (v > .02 && !r.speaking) {
        lastV = now; heard = true
        if (!base.r) base = { r: v, p: p || 150 }
        base.r += (v-base.r)*.02; if (p) base.p += (p-base.p)*.03
        sm.a += (v/base.r - sm.a)*.2; if (p) sm.p += (p/base.p - sm.p)*.2
        const { a, p: q } = sm
        setMood(a > 1.45 || q > 1.2 ? 'excited' : a > 1.15 && q < .95 ? 'serious' : a < .7 ? (q < .92 ? 'concerned' : 'calm') : 'happy')
      } else if (!r.speaking && now - lastV > 900) setMood('happy')
      if (heard && !r.speaking && now - lastV > 1400) { heard = false; say(['r1','r2','r3'][Math.floor(Math.random()*3)]) }
      const status = r.speaking ? 'sp' : 'ls'
      setCall((c) => c.status === status ? c : { ...c, status })
      r.raf = requestAnimationFrame(analyse)
    }
    r.timer = setTimeout(() => { say('g'); analyse() }, 600)
  }

  const endCall = () => { stop(); setCall({ active: false, status: '', cap: 'cap', demo: false }); setMood('happy') }
  const toggleMute = () => { r.muted = !r.muted; setMuted(r.muted) }

  return { mood, msgs, ask, call, startCall, endCall, muted, toggleMute, waveRef }
}

function pitch(b, sr) {
  const n = b.length
  let best = -1, bc = 0, e = 0
  for (let i = 0; i < n; i += 2) e += b[i]*b[i]
  for (let l = Math.floor(sr/400); l < Math.floor(sr/70); l++) {
    let c = 0
    for (let i = 0; i < n-l; i += 2) c += b[i]*b[i+l]
    if (c > bc) { bc = c; best = l }
  }
  return bc > .3*e && best > 0 ? sr/best : 0
}
