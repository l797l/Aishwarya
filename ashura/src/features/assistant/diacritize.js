import { API } from '../../services/http.js'

// بدون حركات صوت Piper العربي يخرّب النطق، لأنه مدرّب على نص مشكّل
const WORDS = {
  'أهلاً': 'أَهْلًا', 'مرحباً': 'مَرْحَبًا', 'هل': 'هَلْ', 'تحتاج': 'تَحْتَاجُ', 'مساعدة': 'مُسَاعَدَةً', 'شكراً': 'شُكْرًا', 'نعم': 'نَعَمْ',
  'باقة': 'بَاقَةً', 'الباقة': 'البَاقَةُ', 'فاتورة': 'فَاتُورَةً', 'الفاتورة': 'الفَاتُورَةُ', 'رصيد': 'رَصِيدٌ', 'إنترنت': 'إِنْتَرْنِتْ',
  'الإنترنت': 'الإِنْتَرْنِتْ', 'اشتراك': 'اشْتِرَاكٌ', 'دينار': 'دِينَارٍ', 'شهرياً': 'شَهْرِيًّا', 'الآن': 'الآنَ', 'تذكرة': 'تَذْكِرَةً',
  'شكوى': 'شَكْوَى', 'خط': 'خَطٌّ', 'عطل': 'عُطْلٌ', 'منطقتك': 'مِنْطَقَتِكَ', 'حسابك': 'حِسَابِكَ', 'لا': 'لَا', 'في': 'فِي', 'من': 'مِنْ', 'على': 'عَلَى',
}
const cache = new Map()
const local = (text) => text.replace(/[\u0600-\u06FF]+/g, (w) => WORDS[w] ?? w)

// يطلب التشكيل الكامل من الـ backend (POST /agent/diacritize). إذا فشل نستخدم القاموس الصغير
export async function diacritize(text) {
  if (/[\u064B-\u0652]/.test(text)) return text // الـ agent أرسله مشكّلاً أصلاً
  if (!API) return local(text)
  if (!cache.has(text)) {
    cache.set(text, fetch(API + '/agent/diacritize', {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }), signal: AbortSignal.timeout(8000),
    }).then((r) => (r.ok ? r.json() : null)).then((d) => d?.text || null).catch(() => null))
  }
  return (await cache.get(text)) ?? local(text)
}
