import { API, post } from './http.js'
const demo = (user) => new Promise((r) => setTimeout(() => r(user), 700))

export const login = (data) => (API ? post('/auth/login', data) : demo({ email: data.email }))
export const register = ({ confirm, ...data }) => (API ? post('/auth/register', data) : demo({ name: data.name, email: data.email }))
export const logout = () => (API ? post('/auth/logout') : demo(null))
