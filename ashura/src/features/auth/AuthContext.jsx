import { createContext, useContext, useState } from 'react'
import * as api from '../../services/auth.js'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }) {
  // للعرض فقط: لا تُخزَّن كلمة المرور. الحماية الحقيقية تكون بالسيرفر
  const [user, setUser] = useState(() => JSON.parse(sessionStorage.getItem('user') || 'null'))
  const save = (u) => { sessionStorage.setItem('user', JSON.stringify(u)); setUser(u) }
  const value = {
    user,
    login: async (d) => save(await api.login(d)),
    register: async (d) => save(await api.register(d)),
    logout: async () => { await api.logout(); save(null) },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
