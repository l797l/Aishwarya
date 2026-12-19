import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import '@fontsource/ibm-plex-sans-arabic/400.css'
import '@fontsource/ibm-plex-sans-arabic/600.css'
import '@fontsource/ibm-plex-sans-arabic/700.css'
import 'react-loading-skeleton/dist/skeleton.css'
import App from './App.jsx'
import './styles/portal.css'
import './styles/auth.css'
import './styles/theme.css'
// staleTime: ما نعيد جلب البيانات كل مرة يرجع المستخدم للتبويب. retry:1 حتى الخطأ يبين بسرعة
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: false, retry: 1 } } })
createRoot(document.getElementById('root')).render(<StrictMode><QueryClientProvider client={queryClient}><App /><Toaster position="bottom-center" richColors /></QueryClientProvider></StrictMode>)
