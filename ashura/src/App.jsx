import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { I18nProvider } from './i18n/index.jsx'
import { AuthProvider, useAuth } from './features/auth/AuthContext.jsx'
import AuthPage from './features/auth/AuthPage.jsx'
import PortalPage from './features/portal/PortalPage.jsx'

const Private = ({ children }) => (useAuth().user ? children : <Navigate to="/login" replace />)

export default function App() {
  return (
    <I18nProvider><AuthProvider><BrowserRouter><Routes>
      <Route path="/" element={<Private><PortalPage /></Private>} />
      <Route path="/login" element={<AuthPage key="login" mode="login" />} />
      <Route path="/register" element={<AuthPage key="register" mode="register" />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes></BrowserRouter></AuthProvider></I18nProvider>
  )
}
