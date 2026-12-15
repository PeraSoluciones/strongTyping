import { HashRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { AppDataProvider, useAppData } from './data/AppDataContext'
import { HomePage } from './features/home/HomePage'
import { Onboarding } from './features/onboarding/Onboarding'
import { ProgressPage } from './features/progress/ProgressPage'
import { SessionRunner } from './features/session/SessionRunner'
import { SettingsProvider } from './features/settings/SettingsContext'

const NAV_ITEMS = [
  { to: '/', label: 'Inicio' },
  { to: '/progreso', label: 'Progreso' },
  { to: '/libre', label: 'Práctica libre' },
  { to: '/ajustes', label: 'Ajustes' },
] as const

function SectionPending({ title }: { title: string }) {
  return (
    <section className="page" aria-labelledby="section-title">
      <h1 id="section-title">{title}</h1>
      <p className="page__note">Esta sección estará lista pronto.</p>
    </section>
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

  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/sesion" element={<SessionRunner />} />
      <Route path="/progreso" element={<ProgressPage />} />
      <Route path="/libre" element={<SectionPending title="Práctica libre" />} />
      <Route path="/ajustes" element={<SectionPending title="Ajustes" />} />
      <Route path="/bienvenida" element={<Onboarding />} />
    </Routes>
  )
}

export default function App() {
  return (
    <SettingsProvider>
      <AppDataProvider>
        <HashRouter>
          <div className="app-shell">
            <header className="app-header">
              <p className="app-brand">strongTyping</p>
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
            </header>
            <main className="app-main">
              <AppRoutes />
            </main>
          </div>
        </HashRouter>
      </AppDataProvider>
    </SettingsProvider>
  )
}
