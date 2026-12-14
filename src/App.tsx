import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import { AppDataProvider } from './data/AppDataContext'
import { HomePage } from './features/home/HomePage'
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
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/sesion" element={<SectionPending title="Sesión de hoy" />} />
                <Route path="/progreso" element={<SectionPending title="Progreso" />} />
                <Route path="/libre" element={<SectionPending title="Práctica libre" />} />
                <Route path="/ajustes" element={<SectionPending title="Ajustes" />} />
                <Route path="/bienvenida" element={<SectionPending title="Bienvenida" />} />
              </Routes>
            </main>
          </div>
        </HashRouter>
      </AppDataProvider>
    </SettingsProvider>
  )
}
