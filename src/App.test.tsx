import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import App from './App'
import { addSession, clearAll, saveProfile, type Profile } from './data/db'

const SESSION_END_MESSAGE = 'Por hoy es suficiente. Volver mañana ayuda a fijar lo aprendido.'

const ONBOARDED_PROFILE: Profile = {
  createdAt: '2026-05-01T12:00:00.000Z',
  route: 'tacto',
  stageId: 19,
  difficulty: 3,
  onboarded: true,
}

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear()
    await clearAll()
    window.location.hash = '#/'
  })

  it('muestra los cuatro enlaces de navegación principal', () => {
    render(<App />)

    expect(screen.getByRole('link', { name: 'Inicio' })).toHaveAttribute('href', '#/')
    expect(screen.getByRole('link', { name: 'Progreso' })).toHaveAttribute('href', '#/progreso')
    expect(screen.getByRole('link', { name: 'Práctica libre' })).toHaveAttribute('href', '#/libre')
    expect(screen.getByRole('link', { name: 'Ajustes' })).toHaveAttribute('href', '#/ajustes')
  })

  it('muestra el botón "Empezar sesión de hoy" en Inicio y navega a /sesion', async () => {
    await saveProfile(ONBOARDED_PROFILE)
    render(<App />)

    const startButton = await screen.findByRole('button', { name: 'Empezar sesión de hoy' })
    fireEvent.click(startButton)

    expect(window.location.hash).toBe('#/sesion')
    expect(await screen.findByText('Paso 1 de 7 · Prueba de referencia')).toBeInTheDocument()
  })

  it('muestra "Practicar otra vez" y la sugerencia de cierre si ya hubo sesión completa hoy', async () => {
    await saveProfile(ONBOARDED_PROFILE)
    await addSession({ id: 'today', at: new Date().toISOString(), completed: true })
    render(<App />)

    const againButton = await screen.findByRole('button', { name: 'Practicar otra vez' })
    expect(screen.queryByRole('button', { name: 'Empezar sesión de hoy' })).toBeNull()
    expect(screen.getByText(SESSION_END_MESSAGE)).toBeInTheDocument()

    fireEvent.click(againButton)
    expect(window.location.hash).toBe('#/sesion')
  })

  it('mantiene "Empezar sesión de hoy" si la sesión de hoy no se completó', async () => {
    await saveProfile(ONBOARDED_PROFILE)
    await addSession({ id: 'today', at: new Date().toISOString(), completed: false })
    render(<App />)

    expect(await screen.findByRole('button', { name: 'Empezar sesión de hoy' })).toBeInTheDocument()
    expect(screen.queryByText(SESSION_END_MESSAGE)).toBeNull()
  })

  it('aplica el tema claro por defecto en <html>', () => {
    render(<App />)

    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('redirige a /bienvenida sin perfil, sin mostrar Inicio ni redirigir antes de cargar', async () => {
    render(<App />)

    expect(window.location.hash).toBe('#/')
    expect(screen.queryByRole('button', { name: 'Empezar sesión de hoy' })).toBeNull()

    await waitFor(() => {
      expect(window.location.hash).toBe('#/bienvenida')
    })
    expect(await screen.findByText('Paso 1 de 5')).toBeInTheDocument()
  })

  it('redirige a /bienvenida si el perfil no ha terminado el onboarding', async () => {
    await saveProfile({ ...ONBOARDED_PROFILE, onboarded: false })
    window.location.hash = '#/progreso'
    render(<App />)

    await waitFor(() => {
      expect(window.location.hash).toBe('#/bienvenida')
    })
    expect(await screen.findByText('Paso 1 de 5')).toBeInTheDocument()
  })

  it('deja entrar a rutas protegidas con el onboarding completado', async () => {
    await saveProfile(ONBOARDED_PROFILE)
    window.location.hash = '#/progreso'
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Progreso' })).toBeInTheDocument()
    expect(window.location.hash).toBe('#/progreso')
  })
})
