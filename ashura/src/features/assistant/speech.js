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

const FEMALE = /female|rana|salma|zariyah|hoda|laila|amira|fatima|noura|sana|aria|jenny|zira|samantha|denise|hortense|julie|amelie|elvira|helena|laura|monica|xiaoxiao|huihui|yaoyao|tingting/i

const play = (src, raise) => new Promise((done) => {
  finish = done
  audio = new Audio(src)
  if (raise) { audio.preservesPitch = false; audio.defaultPlaybackRate = 1.18 }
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
  const same = list.filter((v) => norm(v.lang).startsWith(locale.slice(0, 2)))
  same.sort((a, b) => (norm(b.lang) === norm(locale)) - (norm(a.lang) === norm(locale)))
  const female = same.find((v) => FEMALE.test(v.name))
  const device = (voice) => new Promise((done) => {
    finish = done
    const u = new SpeechSynthesisUtterance(text)
    u.voice = voice; u.lang = voice.lang
    if (!female) u.pitch = 1.4
    u.onend = () => done(true); u.onerror = () => done(false)
    speechSynthesis.speak(u)
  })
  if (female) return device(female)
  const playBlob = async (blob, raise) => {
    if (!alive()) return true
    const url = URL.createObjectURL(blob)
    const ok = await play(url, raise)
    URL.revokeObjectURL(url)
    return ok
  }
  if (API) {
    try {
      const res = await fetch(API + '/agent/tts', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang: locale, text, gender: 'female' }) })
      if (res.ok) return playBlob(await res.blob())
    } catch { /* نجرب صوت المتصفح */ }
  }
  if (!alive()) return true
  if (same[0]) return device(same[0])
  if (!locale.startsWith('ar')) return false
  try {
    onLoading(true)
    const blob = await arabicSpeech(text)
    return await playBlob(blob, true)
  } catch (e) {
    console.error(e)
    return false
  } finally { onLoading(false) }
}
