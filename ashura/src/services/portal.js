import { API, get, post } from './http.js'
import mock, { overview } from './mock.js'

const wait = (v, ms = 700) => new Promise((r) => setTimeout(() => r(v), ms))
// أي قسم ما يرجع من السيرفر ينملي من البيانات الافتراضية. العمليات (الدفع وغيره) ما إلها بديل وهمي
export async function getOverview(lang) {
  if (!API) return wait(overview(lang), 1400)
  const base = overview(lang)
  try {
    const data = await get('/portal/overview?lang=' + lang)
    let isFallback = false
    for (const key of Object.keys(base)) {
      const value = data?.[key]
      if (value == null) { data[key] = base[key]; isFallback = true }
      else if (!Array.isArray(value)) data[key] = { ...base[key], ...value }
    }
    return { ...data, isFallback }
  } catch {
    return { ...base, isFallback: true }
  }
}
export const testSpeed = () => (API ? post('/internet/speed-test') : wait(mock.internet, 1200))
export const payBill = () => (API ? post('/billing/pay') : wait().then(() => { mock.bill.status = mock.invoices[0].status = 'paid' }))
export const restartRouter = () => (API ? post('/router/restart') : wait())
