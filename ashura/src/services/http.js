// بدون VITE_API_URL يشتغل المشروع بوضع تجريبي
export const API = import.meta.env.VITE_API_URL

export async function post(path, body) {
  const res = await fetch(API + path, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  })
  if (!res.ok) throw new Error(res.status)
  return res.status === 204 ? null : res.json()
}

export async function get(path) {
  const res = await fetch(API + path, { credentials: 'include', signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw new Error(res.status)
  return res.json()
}
