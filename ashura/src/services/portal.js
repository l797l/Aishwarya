import { API, get, post } from './http.js'
import mock from './mock.js'

const wait = (v, ms = 700) => new Promise((r) => setTimeout(() => r(v), ms))
export const getOverview = () => (API ? get('/portal/overview') : wait(mock))
export const testSpeed = () => (API ? post('/internet/speed-test') : wait(mock.internet, 1200))
export const payBill = () => (API ? post('/billing/pay') : wait())
export const restartRouter = () => (API ? post('/router/restart') : wait())
