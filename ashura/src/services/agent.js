import { API, post } from './http.js'

// العقد مع الـ agent: نرسل اللغة والنص، ويرجع { reply, audioUrl? }
export const askAgent = ({ lang, text, sessionId, demoReply }) =>
  API ? post('/agent/chat', { lang, text, sessionId })
      : new Promise((r) => setTimeout(() => r({ reply: demoReply }), 1800))
