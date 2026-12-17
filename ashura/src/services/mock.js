import ar from '../i18n/locales/ar.js'
import en from '../i18n/locales/en.js'
import fr from '../i18n/locales/fr.js'
import es from '../i18n/locales/es.js'
import zh from '../i18n/locales/zh.js'

const DICTS = { ar, en, fr, es, zh }
const data = {
  account: { number: '496820' },
  plan: { name: 'Fiber 500', speed: 500 },
  bill: { amount: 49, currency: 'USD', dueDate: '2026-12-26', status: 'due', card: 'Visa •••• 4417' },
  internet: { online: true, down: 487, up: 245, ping: 8, ssid: 'Ashura_5G' },
  devices: [{ type: 'phone', name: 'Samsung' }, { type: 'laptop', name: 'Laptop' }, { type: 'tv', name: 'Smart TV' }, { type: 'tablet', name: 'iPad' }],
  activity: [{ type: 'invoice', date: '2026-12-14' }, { type: 'payment', date: '2026-11-28' }],
  invoices: [{ month: '2026-12', amount: 49, status: 'due' }, { month: '2026-11', amount: 49, status: 'paid' }, { month: '2026-10', amount: 49, status: 'paid' }],
}

// يحاكي رد السيرفر، وتحذفه من تربط الـ backend
export const overview = (lang) => structuredClone({
  ...data,
  faq: [1, 2, 3].map((n) => ({ q: DICTS[lang]['q_' + n], a: DICTS[lang]['a_' + n] })),
})
export default data
