import { API, get, post } from './http.js'

// العقد مع الـ agent: نرسل اللغة والنص (voice=true إذا الرسالة منطوقة فيرجع الرد مشكّلاً)، ويرجع { reply, changed, audioUrl? }
export const askAgent = ({ lang, text, sessionId, demoReply, voice }) =>
  API ? post('/agent/chat', { lang, text, sessionId, voice: !!voice })
      : new Promise((r) => setTimeout(() => r({ reply: demoReply }), 1800))

// المحادثة المحفوظة للحساب
export const getHistory = () => (API ? get('/agent/history') : Promise.resolve([]))
