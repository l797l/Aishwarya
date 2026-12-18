import { useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useI18n } from '../../i18n/index.jsx'
import { useAuth } from './AuthContext.jsx'
import LanguageMenu from '../../i18n/LanguageMenu.jsx'
import Logo from '../../components/Logo.jsx'
import Face from '../assistant/Face.jsx'
import { useFaceAnimation, createFaceState, MOODS } from '../assistant/useFaceAnimation.js'

const FIELDS = {
  login: [['email', 'email', 'email'], ['password', 'password', 'current-password']],
  register: [['name', 'text', 'name'], ['email', 'email', 'email'], ['phone', 'tel', 'tel'], ['password', 'password', 'new-password'], ['confirm', 'password', 'new-password']],
}

function validate(mode, v) {
  const errors = {}
  for (const [name] of FIELDS[mode]) if (!v[name]?.trim()) errors[name] = 'eReq'
  if (v.email && !/^\S+@\S+\.\S+$/.test(v.email)) errors.email = 'eEmail'
  if (mode === 'register') {
    if (v.phone && !/^\+?[\d\s]{7,15}$/.test(v.phone)) errors.phone = 'ePhone'
    if (v.password && !/^(?=.*\p{L})(?=.*\d).{8,}$/u.test(v.password)) errors.password = 'ePass'
    if (v.confirm && v.confirm !== v.password) errors.confirm = 'eMatch'
  }
  return errors
}

export default function AuthPage({ mode }) {
  const { t } = useI18n()
  const auth = useAuth()
  const [values, setValues] = useState({})
  const [errors, setErrors] = useState({})
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const face = useRef({ ...createFaceState(), keepMood: true }).current
  useFaceAnimation(face)
  if (auth.user) return <Navigate to="/" replace />

  const mood = (m, eye) => Object.assign(face.T, MOODS[m], eye !== undefined && { eye })

  const submit = async (e) => {
    e.preventDefault()
    const found = validate(mode, values)
    setErrors(found); setFailed(false)
    const first = Object.keys(found)[0]
    if (first) { mood('concerned'); e.target.elements[first].focus(); return }
    setBusy(true)
    try { await auth[mode](values) } catch (err) { setFailed(err.message === '401' ? 'eLogin' : err.message === '409' ? 'eExists' : err.message === '429' ? 'eLimit' : 'eServer'); setBusy(false); mood('concerned') }
  }

  return (
    <div className="auth">
      <div className="auth-side">
        <Logo />
        <div className="stage">
          <svg className="orbit" viewBox="0 0 210 210"><circle cx="105" cy="105" r="100" fill="none" stroke="#2a7d68" strokeDasharray="3 7" /><circle cx="105" cy="5" r="4" fill="#6ee7b7" /></svg>
          <Face style={{ position: 'absolute', inset: 18 }} />
        </div>
        <h2>{t('hello')}</h2>
      </div>
      <main className="auth-main">
        <LanguageMenu />
        <form className="card" onSubmit={submit} noValidate>
          <h1>{t(mode)}</h1>
          {FIELDS[mode].map(([name, type, complete]) => (
            <label key={name}>
              <span>{t(name)}</span>
              <span className="field">
                <input
                  name={name} autoComplete={complete} dir={type === 'text' ? 'auto' : 'ltr'}
                  type={type === 'password' && show ? 'text' : type}
                  value={values[name] ?? ''} aria-invalid={!!errors[name]}
                  onFocus={() => mood('happy', type === 'password' && !show ? 0.1 : 1)}
                  onChange={(e) => { setValues({ ...values, [name]: e.target.value }); setErrors({ ...errors, [name]: null }) }}
                />
                {type === 'password' && <button type="button" onClick={() => { setShow(!show); mood('happy', show ? 0.1 : 1) }}>{t(show ? 'hide' : 'show')}</button>}
              </span>
              {errors[name] && <small role="alert">{t(errors[name])}</small>}
            </label>
          ))}
          {failed && <small role="alert">{t(failed)}</small>}
          <button className="bp" disabled={busy}>{busy ? '…' : t(mode)}</button>
          <p className="mut">
            {t(mode === 'login' ? 'noAcc' : 'hasAcc')}{' '}
            <Link to={mode === 'login' ? '/register' : '/login'}>{t(mode === 'login' ? 'register' : 'login')}</Link>
          </p>
        </form>
      </main>
    </div>
  )
}
