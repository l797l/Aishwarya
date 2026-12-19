import { arabicSpeech } from './arabicVoice.js'
import { arabize } from './arabize.js'
import { diacritize } from './diacritize.js'
import { API } from '../../services/http.js'

export const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
const FEMALE = /female|rana|salma|zariyah|hoda|laila|amira|fatima|noura|sana|aria|jenny|zira|samantha|denise|hortense|julie|amelie|elvira|helena|laura|monica|xiaoxiao|huihui|yaoyao|tingting/i
const norm = (s) => s.replace('_', '-').toLowerCase()

let audio, finish
export function stopSpeaking() {
  window.speechSynthesis?.cancel()
  audio?.pause()
  finish?.(true)
}

// ---------- أصوات الجهاز (القائمة تنحفظ، ولا ننتظر كل مرة) ----------
let voiceList = [], voicesTried = false
const loadVoices = () => new Promise((done) => {
  const synth = window.speechSynthesis
  const get = () => (voiceList = synth ? synth.getVoices() : [])
  if (!synth || get().length || voicesTried) return done(voiceList)
  voicesTried = true
  synth.addEventListener('voiceschanged', () => done(get()), { once: true })
  setTimeout(() => done(get()), 600)
})
const pickVoices = (locale) => {
  const same = voiceList.filter((v) => norm(v.lang).startsWith(locale.slice(0, 2)))
  same.sort((a, b) => (norm(b.lang) === norm(locale)) - (norm(a.lang) === norm(locale)))
  return { female: same.find((v) => FEMALE.test(v.name)), any: same[0] }
}
const deviceSpeak = (text, voice, pitch, onStart) => new Promise((done) => {
  finish = done
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice; u.lang = voice.lang
  if (pitch) u.pitch = pitch
  u.onstart = () => onStart?.()
  u.onend = () => done(true); u.onerror = () => done(false)
  speechSynthesis.speak(u)
})

// ---------- تشغيل ملفات صوت ----------
const play = (src, raise, onStart) => new Promise((done) => {
  finish = done
  audio = new Audio(src)
  if (raise) { audio.preservesPitch = false; audio.defaultPlaybackRate = 1.08 }
  audio.onplaying = () => onStart?.()
  audio.onended = () => done(true)
  audio.onerror = () => done(false)
  audio.play().catch(() => done(false))
})
const playBlob = async (blob, raise, onStart) => {
  const url = URL.createObjectURL(blob)
  const ok = await play(url, raise, onStart)
  URL.revokeObjectURL(url)
  return ok
}

// ---------- صوت السيرفر مع كاش، وتقسيم الجمل حتى يبدي بأول جملة ----------
const cache = new Map()
const fetchTts = (text, locale) => {
  const key = locale + '|' + text
  if (!cache.has(key)) {
    const p = fetch(API + '/agent/tts', {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lang: locale, text, gender: 'female' }), signal: AbortSignal.timeout(15000),
    }).then((res) => (res.ok ? res.blob() : null)).catch(() => null)
    cache.set(key, p)
    p.then((b) => { if (!b) cache.delete(key) })
    if (cache.size > 40) cache.delete(cache.keys().next().value)
  }
  return cache.get(key)
}

export function chunk(text) {
  const out = []
  let cur = ''
  for (const s of text.split(/(?<=[.!?؟…。！？])\s+/)) {
    cur = cur ? cur + ' ' + s : s
    if (cur.length >= (out.length ? 90 : 30)) { out.push(cur); cur = '' }
  }
  if (cur) out.push(cur)
  return out.slice(0, 5)
}

async function playChunks(parts, synth, alive, raise, eager, onStart) {
  const ready = eager ? parts.map(synth) : []
  let next = eager ? ready[0] : synth(parts[0])
  for (let i = 0; i < parts.length; i++) {
    const blob = await next
    if (!alive()) return true
    if (!blob) return false
    if (i + 1 < parts.length) next = eager ? ready[i + 1] : synth(parts[i + 1]) // يحضّر التالي وهو يشغّل الحالي
    if (!(await playBlob(blob, raise, onStart))) return false
  }
  return true
}

// للصوت المحلي والـ Piper فقط: الأسماء الإنكليزية تنكتب بحروف عربية. صوت السيرفر ما يحتاجها لأنه يقرأ الإنكليزي بصوت إنكليزي
const prepare = (text, locale) => (locale.startsWith('ar') ? arabize(text) : text)
// الصوت العصبي يقرأ التشكيل مثل نشرة أخبار، فنشيله منه
const plain = (s) => s.replace(/[\u064B-\u0652\u0670]/g, '')
// ملف واحد لكل رد (بدون فواصل بين الجمل). نقسم فقط إذا طويل
const serverParts = (text) => (text.length <= 580 ? [text] : chunk(text))

// تسخين: نجلب صوت التحية قبل ما نحتاجه
export async function prefetch(text, locale) {
  if (!API) return
  serverParts(plain(text)).forEach((p) => fetchTts(p, locale))
}

// الأولوية: audioUrl، صوت السيرفر العصبي (عربي + إنكليزي بنفس الجملة)، صوت الجهاز، وآخر شي Piper العربي المشكّل
export async function speak(text, locale, audioUrl, alive, onLoading, onStart) {
  if (audioUrl && (await play(audioUrl, false, onStart))) return true
  const clean = plain(text)
  if (API && (await playChunks(serverParts(clean), (p) => fetchTts(p, locale), alive, false, true, onStart))) return true
  if (!alive()) return true
  await loadVoices()
  if (!alive()) return true
  const spoken = prepare(clean, locale)
  const { female, any } = pickVoices(locale)
  if (female) return deviceSpeak(spoken, female, 0, onStart)
  if (any) return deviceSpeak(spoken, any, 1.1, onStart)
  if (!locale.startsWith('ar')) return false
  try {
    onLoading(true)
    return await playChunks(chunk(spoken), (p) => diacritize(p).then(arabicSpeech).catch(() => null), alive, true, false, onStart)
  } catch (e) {
    console.error(e)
    return false
  } finally { onLoading(false) }
}
