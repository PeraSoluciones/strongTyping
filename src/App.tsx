import { useEffect, useState } from 'react'
import { HashRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { AppDataProvider, useAppData } from './data/AppDataContext'
import { FreePractice } from './features/free/FreePractice'
import { HomePage } from './features/home/HomePage'
import { Onboarding } from './features/onboarding/Onboarding'
import { ProgressPage } from './features/progress/ProgressPage'
import { SessionRunner } from './features/session/SessionRunner'
import { SettingsPage } from './features/settings/SettingsPage'
import { SettingsProvider } from './features/settings/SettingsContext'

const DEVICE_NOTICE = 'strongTyping está pensado para computador con teclado físico'
const MIN_DESKTOP_WIDTH = 900

const NAV_ITEMS = [
  { to: '/', label: 'Inicio' },
  { to: '/progreso', label: 'Progreso' },
  { to: '/libre', label: 'Práctica libre' },
  { to: '/ajustes', label: 'Ajustes' },
] as const

function needsDeviceNotice(): boolean {
  if (window.innerWidth < MIN_DESKTOP_WIDTH) {
    return true
  }
  if (typeof window.matchMedia !== 'function') {
    return false
  }
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const anyFine = window.matchMedia('(any-pointer: fine)').matches
  return coarse && !anyFine
}

function DeviceNotice() {
  const [dismissed, setDismissed] = useState(false)
  const [needed, setNeeded] = useState(needsDeviceNotice)

  useEffect(() => {
    const update = () => setNeeded(needsDeviceNotice())
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  if (!needed || dismissed) {
    return null
  }

  return (
    <aside className="device-notice" aria-label="Aviso de dispositivo">
      <p className="device-notice__text">{DEVICE_NOTICE}</p>
      <button type="button" className="button" onClick={() => setDismissed(true)}>
        Entendido
      </button>
    </aside>
  )
}

// Mientras AppData carga no se pinta la ruta: evita mostrar Inicio antes de saber si hay perfil.
function AppRoutes() {
  const { ready, profile } = useAppData()
  const { pathname } = useLocation()

  if (!ready) {
    return null
  }

  const onboarded = profile !== null && profile.onboarded
  if (!onboarded && pathname !== '/bienvenida') {
    return <Navigate to="/bienvenida" replace />
  }
  if (onboarded && pathname === '/bienvenida') {
    return <Navigate to="/" replace />
  }

  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/sesion" element={<SessionRunner />} />
      <Route path="/progreso" element={<ProgressPage />} />
      <Route path="/libre" element={<FreePractice />} />
      <Route path="/ajustes" element={<SettingsPage />} />
      <Route path="/bienvenida" element={<Onboarding />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function AppShell() {
  const { ready, profile } = useAppData()
  const showNav = ready && profile !== null && profile.onboarded

  return (
    <div className="app-shell">
      <DeviceNotice />
      <header className="app-header">
        <p className="app-brand">strongTyping</p>
        {showNav && (
          <nav className="app-nav" aria-label="Navegación principal">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className="app-nav__link"
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>
      <main className="app-main">
        <AppRoutes />
      </main>
    </div>
  )
}

export default function App() {
  return (
    <SettingsProvider>
      <AppDataProvider>
        <HashRouter>
          <AppShell />
        </HashRouter>
      </AppDataProvider>
    </SettingsProvider>
  )
}
