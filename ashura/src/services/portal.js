
import { API, get, post } from './http.js'
import mock, { overview } from './mock.js'

const wait = (v, ms = 700) => new Promise((r) => setTimeout(() => r(v), ms))

// أي قسم ما يجي من السيرفر (undefined) ينملي من البيانات الافتراضية. null يعني ماكو بيانات فعلاً ويبقى null
export async function getOverview(lang) {
  if (!API) return wait(overview(lang), 1400)
  const base = overview(lang)
  try {
    const data = await get('/portal/overview?lang=' + lang)
    let isFallback = false
    for (const key of Object.keys(base)) {
      const value = data?.[key]
      if (value === undefined) { data[key] = base[key]; isFallback = true }
      else if (value && !Array.isArray(value)) data[key] = { ...base[key], ...value }
    }
    return { ...data, isFallback }
  } catch (e) {
    if (e.message === '401') throw e
    return { ...base, isFallback: true }
  }
}

// العمليات ما إلها بديل وهمي إلا بالوضع التجريبي (بدون VITE_API_URL)
export const payBill = (billId) => (API ? post('/billing/pay', { billId }) : wait().then(() => { mock.bill.status = mock.invoices[0].status = 'paid' }))
