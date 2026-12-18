// بدون VITE_API_URL يشتغل المشروع بوضع تجريبي
export const API = import.meta.env.VITE_API_URL

export async function post(path, body) {
  const res = await fetch(API + path, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  })
  if (!res.ok) return fail(res, path)
  return res.status === 204 ? null : res.json()
}

export async function get(path) {
  const res = await fetch(API + path, { credentials: 'include', signal: AbortSignal.timeout(8000) })
  if (!res.ok) return fail(res, path)
  return res.json()
}

// الجلسة انتهت: نرجع المستخدم لصفحة الدخول
function fail(res, path) {
  if (res.status === 401 && !path.startsWith('/auth/login')) {
    sessionStorage.removeItem('user')
    location.assign('/login')
  }
  throw new Error(res.status)
}
