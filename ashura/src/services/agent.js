import { API, post } from './http.js'

export const askAgent = ({ lang, text, sessionId, demoReply }) =>
  API ? post('/agent/chat', { lang, text, sessionId })
      : new Promise((r) => setTimeout(() => r({ reply: demoReply }), 1800))
