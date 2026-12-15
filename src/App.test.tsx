import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import App from './App'
import { addSession, clearAll, saveProfile, type Profile } from './data/db'

const SESSION_END_MESSAGE = 'Por hoy es suficiente. Volver mañana ayuda a fijar lo aprendido.'
const DEVICE_NOTICE = 'strongTyping está pensado para computador con teclado físico'
const INITIAL_WIDTH = window.innerWidth
const INITIAL_MATCH_MEDIA = window.matchMedia

function setViewport(width: number): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width })
}

function stubMatchMedia(matches: Record<string, boolean>): void {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: matches[query] ?? false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  })
}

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
    setViewport(INITIAL_WIDTH)
    restoreMatchMedia()
  })

  afterEach(() => {
    setViewport(INITIAL_WIDTH)
    restoreMatchMedia()
  })

  function restoreMatchMedia(): void {
    if (INITIAL_MATCH_MEDIA === undefined) {
      Reflect.deleteProperty(window, 'matchMedia')
    } else {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: INITIAL_MATCH_MEDIA,
      })
    }
  }

  it('muestra los cuatro enlaces de navegación principal con el onboarding completado', async () => {
    await saveProfile(ONBOARDED_PROFILE)
    render(<App />)

    expect(await screen.findByRole('link', { name: 'Inicio' })).toHaveAttribute('href', '#/')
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

  it('redirige a /bienvenida sin perfil, sin nav ni Inicio y sin redirigir antes de cargar', async () => {
    render(<App />)

    expect(window.location.hash).toBe('#/')
    expect(screen.queryByRole('navigation', { name: 'Navegación principal' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Empezar sesión de hoy' })).toBeNull()

    await waitFor(() => {
      expect(window.location.hash).toBe('#/bienvenida')
    })
    expect(await screen.findByText('Paso 1 de 5')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Navegación principal' })).toBeNull()
  })

  it('redirige a /bienvenida y oculta la navegación si el perfil no ha terminado el onboarding', async () => {
    await saveProfile({ ...ONBOARDED_PROFILE, onboarded: false })
    window.location.hash = '#/progreso'
    render(<App />)

    await waitFor(() => {
      expect(window.location.hash).toBe('#/bienvenida')
    })
    expect(await screen.findByText('Paso 1 de 5')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Navegación principal' })).toBeNull()
  })

  it('redirige a Inicio si un usuario ya con onboarding visita /bienvenida', async () => {
    await saveProfile(ONBOARDED_PROFILE)
    window.location.hash = '#/bienvenida'
    render(<App />)

    expect(await screen.findByRole('button', { name: 'Empezar sesión de hoy' })).toBeInTheDocument()
    await waitFor(() => {
      expect(window.location.hash).toBe('#/')
    })
    expect(screen.queryByText('Paso 1 de 5')).toBeNull()
  })

  it('muestra un aviso de dispositivo calmado si la ventana es angosta y permite cerrarlo', async () => {
    await saveProfile(ONBOARDED_PROFILE)
    setViewport(600)
    render(<App />)

    expect(await screen.findByText(DEVICE_NOTICE)).toBeInTheDocument()
    expect(
      await screen.findByRole('button', { name: 'Empezar sesión de hoy' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Entendido' }))
    expect(screen.queryByText(DEVICE_NOTICE)).toBeNull()
  })

  it('muestra el aviso con puntero grueso sin puntero fino y no lo muestra si hay puntero fino', async () => {
    await saveProfile(ONBOARDED_PROFILE)
    stubMatchMedia({ '(pointer: coarse)': true, '(any-pointer: fine)': true })
    const first = render(<App />)
    await screen.findByRole('button', { name: 'Empezar sesión de hoy' })
    expect(screen.queryByText(DEVICE_NOTICE)).toBeNull()
    first.unmount()

    stubMatchMedia({ '(pointer: coarse)': true, '(any-pointer: fine)': false })
    render(<App />)
    expect(await screen.findByText(DEVICE_NOTICE)).toBeInTheDocument()
  })

  it('no muestra el aviso de dispositivo en un computador de escritorio', async () => {
    await saveProfile(ONBOARDED_PROFILE)
    render(<App />)

    await screen.findByRole('button', { name: 'Empezar sesión de hoy' })
    expect(screen.queryByText(DEVICE_NOTICE)).toBeNull()
  })

  it('deja entrar a rutas protegidas con el onboarding completado', async () => {
    await saveProfile(ONBOARDED_PROFILE)
    window.location.hash = '#/progreso'
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Progreso' })).toBeInTheDocument()
    expect(window.location.hash).toBe('#/progreso')
  })

  it('redirige una ruta desconocida a Inicio', async () => {
    await saveProfile(ONBOARDED_PROFILE)
    window.location.hash = '#/ruta-desconocida'
    render(<App />)

    expect(
      await screen.findByRole('button', { name: 'Empezar sesión de hoy' }),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(window.location.hash).toBe('#/')
    })
  })
})
