import { render, screen, waitFor, within } from '@testing-library/react'
import App from '../../App'
import {
  addResult as persistResult,
  addSession as persistSession,
  clearAll,
  saveProfile,
  type Profile,
  type Result,
} from '../../data/db'

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    createdAt: new Date(2026, 4, 1, 12, 0).toISOString(),
    route: 'aprender',
    stageId: 2,
    difficulty: 3,
    onboarded: true,
    ...overrides,
  }
}

function makeReference(overrides: Partial<Result> = {}): Result {
  return {
    id: crypto.randomUUID(),
    kind: 'reference',
    at: new Date(2026, 4, 20, 12, 0).toISOString(),
    stageId: 2,
    wpm: 15,
    accuracy: 0.95,
    chars: 100,
    errors: 5,
    ...overrides,
  }
}

function setClock(hour: number): void {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 4, 20, hour, 0, 0))
}

async function renderHome(profile: Profile = makeProfile()): Promise<void> {
  await saveProfile(profile)
  window.location.hash = '#/'
  render(<App />)
  await screen.findByRole('heading', { level: 1, name: 'Escribe con confianza, a tu ritmo' })
}

beforeEach(async () => {
  localStorage.clear()
  await clearAll()
  window.location.hash = '#/'
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.style.removeProperty('--practice-size')
  document.documentElement.style.removeProperty('--font-scale')
})

afterEach(() => {
  vi.useRealTimers()
})

describe('HomePage', () => {
  it('sin perfil redirige a /bienvenida y no muestra Inicio', async () => {
    render(<App />)

    expect(screen.queryByRole('button', { name: 'Empezar sesión de hoy' })).toBeNull()
    await waitFor(() => {
      expect(window.location.hash).toBe('#/bienvenida')
    })
    expect(await screen.findByText('Paso 1 de 5')).toBeInTheDocument()
  })

  it.each([
    { hour: 9, greeting: 'Buenos días' },
    { hour: 15, greeting: 'Buenas tardes' },
    { hour: 22, greeting: 'Buenas noches' },
  ])('a las $hour h saluda con «$greeting»', async ({ hour, greeting }) => {
    setClock(hour)
    await renderHome()

    expect(screen.getByText(greeting)).toBeInTheDocument()
  })

  it('muestra la racha actual de días completados', async () => {
    setClock(10)
    for (const day of [18, 19, 20]) {
      await persistSession({
        id: `s-${day}`,
        at: new Date(2026, 4, day, 9, 0, 0).toISOString(),
        completed: true,
      })
    }
    await renderHome()

    const streakPanel = screen.getByText('Racha').closest('div')
    expect(streakPanel).not.toBeNull()
    expect(streakPanel).toHaveTextContent('3 días')
  })

  it('muestra la etapa actual con su nombre y sus teclas como keycaps', async () => {
    await renderHome(makeProfile({ stageId: 2 }))

    expect(screen.getByText('Etapa actual')).toBeInTheDocument()
    expect(screen.getByText('Fila central: d, k')).toBeInTheDocument()
    const keys = screen.getByRole('list', { name: 'Teclas de la etapa' })
    const items = within(keys).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(['d', 'k'])
    for (const item of items) {
      expect(item.querySelector('.keycap')).not.toBeNull()
    }
  })

  it('dibuja un sparkline de referencias con los valores en su aria-label', async () => {
    setClock(10)
    await persistResult(
      makeReference({ at: new Date(2026, 4, 6, 12, 0).toISOString(), wpm: 12 }),
    )
    await persistResult(
      makeReference({ at: new Date(2026, 4, 13, 12, 0).toISOString(), wpm: 15 }),
    )
    await persistResult(
      makeReference({ at: new Date(2026, 4, 20, 12, 0).toISOString(), wpm: 18 }),
    )
    await renderHome()

    const sparkline = screen.getByRole('img', {
      name: 'Pruebas de referencia semanal: 12 PPM, 15 PPM, 18 PPM',
    })
    expect(sparkline.querySelector('polyline')).not.toBeNull()
    expect(sparkline.querySelectorAll('circle')).toHaveLength(3)
    expect(screen.queryByText('Toca tu prueba semanal')).toBeNull()
  })

  it('avisa «Toca tu prueba semanal» si falta la referencia de esta semana', async () => {
    setClock(10)
    await persistResult(
      makeReference({ at: new Date(2026, 4, 12, 12, 0).toISOString(), wpm: 12 }),
    )
    await renderHome()

    expect(screen.getByText('Toca tu prueba semanal')).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: 'Pruebas de referencia semanal: 12 PPM' }),
    ).toBeInTheDocument()
  })

  it('muestra un estado vacío y el aviso semanal si nunca hubo referencias', async () => {
    setClock(10)
    await renderHome()

    expect(screen.getByText('Toca tu prueba semanal')).toBeInTheDocument()
    expect(screen.getByText('Aún no hay pruebas de referencia.')).toBeInTheDocument()
    expect(screen.queryByRole('img')).toBeNull()
  })
})
