
// صوت عربي يشتغل داخل المتصفح (Piper). أول استخدام ينزّل الموديل ويحتاج إنترنت
export async function arabicSpeech(text) {
  const tts = await import('@diffusionstudio/vits-web')
  return tts.predict({ text, voiceId: 'ar_JO-kareem-medium' })
}
