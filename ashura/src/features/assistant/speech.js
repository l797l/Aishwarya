import { arabicSpeech } from './arabicVoice.js'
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

// الأولوية: audioUrl، صوت الجهاز، /agent/tts، ثم الصوت العربي بالمتصفح
export async function speak(text, locale, audioUrl, alive, onLoading) {
  if (audioUrl && await play(audioUrl)) return true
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
  const playBlob = async (blob) => {
    if (!alive()) return true
    const url = URL.createObjectURL(blob)
    const ok = await play(url)
    URL.revokeObjectURL(url)
    return ok
  }
  if (API) {
    try {
      const res = await fetch(API + '/agent/tts', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang: locale, text }) })
      if (res.ok) return playBlob(await res.blob())
    } catch { /* نجرب صوت المتصفح */ }
  }
  if (!locale.startsWith('ar') || !alive()) return !alive()
  try {
    onLoading(true)
    const blob = await arabicSpeech(text)
    return await playBlob(blob)
  } catch (e) {
    console.error(e)
    return false
  } finally { onLoading(false) }
}
