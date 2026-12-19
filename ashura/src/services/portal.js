import { API, get, post } from './http.js'
import mock, { overview } from './mock.js'

const wait = (v, ms = 400) => new Promise((r) => setTimeout(() => r(v), ms))

// VITE_MOCK_FALLBACK=1 يرجّع البيانات الوهمية إذا الـ backend ما اشتغل (للعرض فقط). بدونه الخطأ يطلع بشاشة مع زر إعادة المحاولة
const MOCK_FALLBACK = import.meta.env.VITE_MOCK_FALLBACK === '1'

export async function getOverview(lang) {
  if (!API) return wait(overview(lang))
  try {
    // 20 ثانية: لما Ollama يشتغل يستهلك المعالج والسيرفر يبطّئ، و8 ثواني كانت تقطع الطلب
    return { ...(await get('/portal/overview?lang=' + lang, 20000)), isFallback: false }
  } catch (e) {
    if (e.message === '401' || !MOCK_FALLBACK) throw e
    console.warn('overview failed, showing mock data', e)
    return { ...overview(lang), isFallback: true }
  }
}

// العمليات ما إلها بديل وهمي إلا بالوضع التجريبي (بدون VITE_API_URL)
export const payBill = (billId) => (API ? post('/billing/pay', { billId }) : wait(null, 700).then(() => { mock.bill.status = mock.invoices[0].status = 'paid' }))
