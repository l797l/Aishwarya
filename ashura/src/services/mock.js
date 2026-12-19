import ar from '../i18n/locales/ar.js'
import en from '../i18n/locales/en.js'
import fr from '../i18n/locales/fr.js'
import es from '../i18n/locales/es.js'
import zh from '../i18n/locales/zh.js'

const DICTS = { ar, en, fr, es, zh }
const data = {
  account: { number: '1', name: 'Ahmed Ali', phone: '07700000001' },
  plan: { id: 2, line: '07700000001', name: 'Plus 30GB', dataLimitGb: 30, minutes: 500, sms: 300, price: 25000, status: 'active' },
  bill: { id: 1, amount: 25000, currency: 'IQD', dueDate: '2026-12-20', status: 'unpaid' },
  usage: { dataUsedGb: 8.5, dataLimitGb: 30, minutesUsed: 200, minutesLimit: 500, smsUsed: 55, smsLimit: 300 },
  network: { online: true, outage: null, area: null },
  activity: [{ type: 'invoice', date: '2026-12-01' }],
  invoices: [{ id: 1, month: '2026-12', amount: 25000, status: 'unpaid' }],
  tickets: [{ id: 1, kind: 'ticket', title: 'Internet', status: 'open', date: '2026-12-14' }],
  plans: [
    { id: 1, name: 'Basic 10GB', dataLimitGb: 10, minutes: 200, sms: 100, price: 15000 },
    { id: 2, name: 'Plus 30GB', dataLimitGb: 30, minutes: 500, sms: 300, price: 25000 },
    { id: 3, name: 'Premium 100GB', dataLimitGb: 100, minutes: 1500, sms: 1000, price: 45000 },
  ],
}
// يحاكي رد السيرفر، وتحذفه من تربط الـ backend
export const overview = (lang) => structuredClone({
  ...data,
  faq: [1, 2, 3].map((n) => ({ q: DICTS[lang]['q_' + n], a: DICTS[lang]['a_' + n] })),
})
export default data
