import { API } from '../../services/http.js'

export const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
let audio, finish

export function stopSpeaking() {
  window.speechSynthesis?.cancel()
  audio?.pause()
  finish?.(true)
}

const voices = () => new Promise((done) => {
  const list = window.speechSynthesis?.getVoices() ?? []
  if (list.length || !window.speechSynthesis) return done(list)
  speechSynthesis.addEventListener('voiceschanged', () => done(speechSynthesis.getVoices()), { once: true })
  setTimeout(() => done(speechSynthesis.getVoices()), 1000)
})

const play = (src) => new Promise((done) => {
  finish = done
  audio = new Audio(src)
  audio.onended = () => done(true)
  audio.onerror = () => done(false)
  audio.play().catch(() => done(false))
})

// الأولوية: صوت السيرفر، ثم صوت الجهاز، ثم /agent/tts. ترجع false إذا ماكو صوت
export async function speak(text, locale, audioUrl, alive) {
  if (audioUrl) return play(audioUrl)
  const list = await voices()
  if (!alive()) return true
  const norm = (s) => s.replace('_', '-').toLowerCase()
  const voice = list.find((v) => norm(v.lang) === norm(locale)) ?? list.find((v) => norm(v.lang).startsWith(locale.slice(0, 2)))
  if (voice) return new Promise((done) => {
    finish = done
    const u = new SpeechSynthesisUtterance(text)
    u.voice = voice; u.lang = voice.lang
    u.onend = () => done(true); u.onerror = () => done(false)
    speechSynthesis.speak(u)
  })
  if (!API) return false
  try {
    const res = await fetch(API + '/agent/tts', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang: locale, text }) })
    if (!res.ok || !alive()) return !alive()
    const url = URL.createObjectURL(await res.blob())
    const ok = await play(url)
    URL.revokeObjectURL(url)
    return ok
  } catch { return false }
}
