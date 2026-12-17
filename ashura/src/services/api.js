// نقطة الربط الوحيدة مع الـ backend: بدّل محتوى كل دالة بـ fetch
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

export async function sendMessage(text) {
  await wait(700)
  const s = text.toLowerCase()
  return /فاتور|bill|due|pay|ادفع/.test(s) ? 'r1' : /اتصال|سرع|connect|speed|slow|بطيء/.test(s) ? 'r2' : /باق|plan/.test(s) ? 'r3' : 'r0'
}
export const testSpeed = () => wait(1200)
export const payBill = async () => {}
export const restartRouter = async () => {}
