import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import Monitor from './Monitor.tsx'

// Each thought map version is loaded on its own, so its CSS only reaches the page that uses it.
const MapApp = lazy(() => import('./map/MapApp.tsx'))
const Admin = lazy(() => import('./map/Admin.tsx'))
const MapV3 = lazy(() => import('./v3/MapApp.tsx'))
const ReportV3 = lazy(() => import('./v3/Report.tsx'))
const ReportV4 = lazy(() => import('./v4ai/Report.tsx'))
const AppV4 = lazy(() => import('./v4/App.tsx'))
const AppV4AI = lazy(() => import('./v4ai/App.tsx')) // /v4/ai = the v4 interface with the real main AI (sandbox, local only); /v4/demo = its recorded demo, /v4/test = the user test (own key, consent), both also online

// /monitor = researcher back end; /map = thought map v2, /map/admin its back office; /v3 = thought map v3 (clinic look, fact spine), /v3/report its AI report; /v4 = the next interface (written replies, no AI), /v4/report = the user test's back office; anything else = the journal.
// The public site (GitHub Pages) opens on the thought map.
const path = '/' + location.pathname.slice(import.meta.env.BASE_URL.length)
const isMonitor = path.startsWith('/monitor')
const isMapAdmin = path.startsWith('/map/admin')
const isV3Report = path.startsWith('/v3/report')
const isV3 = path.startsWith('/v3')
const isV4Report = path.startsWith('/v4/report')
const isV4AI = path.startsWith('/v4/ai') || path.startsWith('/v4/demo') || path.startsWith('/v4/test')
const isV4 = path.startsWith('/v4')
const isMap = path.startsWith('/map') || (import.meta.env.VITE_HOME === 'map' && !isMonitor && !isV3 && !isV4)
document.title = isMonitor ? 'Monitor' : isMapAdmin ? 'Thought map · back office' : isV3Report || isV4Report ? 'Thought map · AI report' : isV3 || isV4 || isMap ? 'Thought map' : 'Journal'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={null}>{isMonitor ? <Monitor /> : isMapAdmin ? <Admin /> : isV3Report ? <ReportV3 /> : isV3 ? <MapV3 /> : isV4Report ? <ReportV4 /> : isV4AI ? <AppV4AI /> : isV4 ? <AppV4 /> : isMap ? <MapApp /> : <App />}</Suspense>
  </StrictMode>,
)
