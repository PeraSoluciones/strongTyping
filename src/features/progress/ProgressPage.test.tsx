import { render, screen, within } from '@testing-library/react'
import App from '../../App'
import {
  addResult as persistResult,
  addSession as persistSession,
  clearAll,
  saveProfile,
  saveStats,
  type Profile,
  type Result,
  type SessionLog,
} from '../../data/db'
import type { StatsMap } from '../../domain/stats'

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    createdAt: new Date(2026, 2, 1, 12, 0).toISOString(),
    route: 'tacto',
    stageId: 19,
    difficulty: 3,
    onboarded: true,
    ...overrides,
  }
}

function makeResult(
  kind: Result['kind'],
  at: Date,
  overrides: Partial<Result> = {},
): Result {
  return {
    id: crypto.randomUUID(),
    kind,
    at: at.toISOString(),
    stageId: 1,
    wpm: 20,
    accuracy: 0.95,
    chars: 100,
    errors: 5,
    ...overrides,
  }
}

function makeSession(id: string, at: Date, completed = true): SessionLog {
  return { id, at: at.toISOString(), completed }
}

async function renderProgress(): Promise<void> {
  render(<App />)
  await screen.findByRole('heading', { name: 'Progreso' })
}

function heatOf(key: HTMLElement): number {
  return Number(key.style.getPropertyValue('--heat').replace('%', ''))
}

beforeEach(async () => {
  localStorage.clear()
  await clearAll()
  window.location.hash = '#/progreso'
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.style.removeProperty('--practice-size')
  document.documentElement.style.removeProperty('--font-scale')
})

describe('ProgressPage', () => {
  it('con dos referencias (18 y 27 PPM a 21 días) muestra "Hace 3 semanas … (+50 %)"', async () => {
    await saveProfile(makeProfile())
    await persistResult(makeResult('reference', new Date(2026, 0, 5, 10), { wpm: 18 }))
    await persistResult(makeResult('reference', new Date(2026, 0, 26, 10), { wpm: 27 }))

    await renderProgress()

    expect(
      screen.getByText('Hace 3 semanas: 18 PPM · Última prueba: 27 PPM (+50 %)'),
    ).toBeInTheDocument()
  })

  it('redondea PPM y porcentaje a enteros', async () => {
    await saveProfile(makeProfile())
    await persistResult(makeResult('reference', new Date(2026, 2, 1, 10), { wpm: 18.4 }))
    await persistResult(makeResult('reference', new Date(2026, 2, 15, 10), { wpm: 26.6 }))

    await renderProgress()

    // (26.6 - 18.4) / 18.4 = 44.57 % → 45 %
    expect(
      screen.getByText('Hace 2 semanas: 18 PPM · Última prueba: 27 PPM (+45 %)'),
    ).toBeInTheDocument()
  })

  it('muestra un delta negativo con menos y una nota tranquila', async () => {
    await saveProfile(makeProfile())
    await persistResult(makeResult('reference', new Date(2026, 1, 1, 10), { wpm: 30 }))
    await persistResult(makeResult('reference', new Date(2026, 1, 15, 10), { wpm: 24 }))

    await renderProgress()

    expect(
      screen.getByText('Hace 2 semanas: 30 PPM · Última prueba: 24 PPM (−20 %)'),
    ).toBeInTheDocument()
    expect(screen.getByText('Es normal tener días más lentos.')).toBeInTheDocument()
  })

  it('usa días si pasó menos de una semana y "1 semana" si es exactamente una', async () => {
    await saveProfile(makeProfile())
    await persistResult(makeResult('reference', new Date(2026, 0, 5, 10), { wpm: 20 }))
    await persistResult(makeResult('reference', new Date(2026, 0, 10, 10), { wpm: 22 }))

    await renderProgress()
    expect(
      screen.getByText('Hace 5 días: 20 PPM · Última prueba: 22 PPM (+10 %)'),
    ).toBeInTheDocument()
  })

  it('escribe "Hace 1 semana" cuando la diferencia es de una semana justa', async () => {
    await saveProfile(makeProfile())
    await persistResult(makeResult('reference', new Date(2026, 0, 5, 10), { wpm: 20 }))
    await persistResult(makeResult('reference', new Date(2026, 0, 15, 10), { wpm: 22 }))

    await renderProgress()
    expect(
      screen.getByText('Hace 1 semana: 20 PPM · Última prueba: 22 PPM (+10 %)'),
    ).toBeInTheDocument()
  })

  it('dice "Hoy" solo cuando la última referencia es de hoy', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 4, 20, 10, 0))
    try {
      await saveProfile(makeProfile())
      await persistResult(makeResult('reference', new Date(2026, 4, 5, 10), { wpm: 18 }))
      await persistResult(makeResult('reference', new Date(2026, 4, 20, 9), { wpm: 27 }))

      await renderProgress()

      expect(
        screen.getByText('Hace 2 semanas: 18 PPM · Hoy: 27 PPM (+50 %)'),
      ).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('sin datos muestra el mensaje para hacer la prueba semanal', async () => {
    await saveProfile(makeProfile())

    await renderProgress()

    expect(
      screen.getByText('Haz tu prueba semanal para ver tu avance.'),
    ).toBeInTheDocument()
  })

  it('marca el cambio de etapa de la serie diaria con un marcador "Etapa N"', async () => {
    await saveProfile(makeProfile({ stageId: 2 }))
    await persistResult(makeResult('mini', new Date(2026, 1, 3, 10), { stageId: 1, wpm: 14 }))
    await persistResult(makeResult('mini', new Date(2026, 1, 4, 10), { stageId: 2, wpm: 16 }))

    await renderProgress()

    const speedChart = screen.getByRole('img', { name: /Velocidad/ })
    expect(screen.getByText('Etapa 2')).toBeInTheDocument()
    expect(screen.queryByText('Etapa 1')).toBeNull()
    expect(document.querySelectorAll('[data-stage-marker]')).toHaveLength(1)
    expect(speedChart.querySelectorAll('[data-stage-marker]')).toHaveLength(1)
  })

  it('dibuja velocidad y precisión con eje desde 0, tope en decena y valores en aria-label', async () => {
    await saveProfile(makeProfile())
    await persistResult(
      makeResult('reference', new Date(2026, 0, 5, 10), { wpm: 18, accuracy: 0.82 }),
    )
    await persistResult(
      makeResult('reference', new Date(2026, 0, 26, 10), { wpm: 27, accuracy: 0.91 }),
    )
    await persistResult(
      makeResult('mini', new Date(2026, 0, 15, 10), { stageId: 3, wpm: 20, accuracy: 0.88 }),
    )

    await renderProgress()

    const speedChart = screen.getByRole('img', { name: /Velocidad/ })
    expect(speedChart).toHaveAttribute(
      'aria-label',
      expect.stringContaining('Referencias: 18 PPM, 27 PPM'),
    )
    expect(speedChart).toHaveAttribute(
      'aria-label',
      expect.stringContaining('Día a día: 20 PPM'),
    )
    // Eje desde 0; 27 PPM → siguiente decena 30; marca intermedia 15.
    expect(within(speedChart).getByText('0')).toBeInTheDocument()
    expect(within(speedChart).getByText('15')).toBeInTheDocument()
    expect(within(speedChart).getByText('30')).toBeInTheDocument()
    expect(within(speedChart).getByText('18 PPM')).toBeInTheDocument()
    expect(within(speedChart).getByText('27 PPM')).toBeInTheDocument()

    const accuracyChart = screen.getByRole('img', { name: /Precisión/ })
    expect(accuracyChart).toHaveAttribute(
      'aria-label',
      expect.stringContaining('Referencias: 82 %, 91 %'),
    )
    expect(accuracyChart).toHaveAttribute(
      'aria-label',
      expect.stringContaining('Día a día: 88 %'),
    )
    expect(within(accuracyChart).getByText('0')).toBeInTheDocument()
    expect(within(accuracyChart).getByText('50')).toBeInTheDocument()
    expect(within(accuracyChart).getByText('100')).toBeInTheDocument()
  })

  it('muestra el mapa de calor con latencia visible, etiqueta accesible, escala y "—" sin datos', async () => {
    await saveProfile(makeProfile({ stageId: 1 }))
    const stats: StatsMap = {
      f: { id: 'f', emaLatency: 240, emaError: 0.1, samples: 20 },
      j: { id: 'j', emaLatency: 1200, emaError: 0.3, samples: 20 },
      ' ': { id: ' ', emaLatency: 180, emaError: 0.02, samples: 30 },
    }
    await saveStats(stats)

    await renderProgress()

    const strongKey = screen.getByRole('img', { name: 'Tecla f: 240 ms, 10 % errores' })
    expect(strongKey).toHaveTextContent('240')
    expect(strongKey).toHaveAttribute('title', 'Tecla f: 240 ms, 10 % errores')
    expect(strongKey).toHaveAttribute('data-has-data', 'true')

    const weakKey = screen.getByRole('img', { name: 'Tecla j: 1200 ms, 30 % errores' })
    expect(weakKey).toHaveTextContent('1200')
    expect(weakKey).toHaveAttribute('title', 'Tecla j: 1200 ms, 30 % errores')

    const emptyKey = screen.getByRole('img', { name: 'Tecla q: sin datos' })
    expect(emptyKey).toHaveTextContent('—')
    expect(emptyKey).toHaveAttribute('title', 'Tecla q: sin datos')
    expect(emptyKey).toHaveAttribute('data-has-data', 'false')

    const spaceKey = screen.getByRole('img', { name: 'Tecla espacio: 180 ms, 2 % errores' })
    expect(spaceKey).toHaveTextContent('180')

    // Etapa 1 → latencia objetivo 60000 / (8 × 5) = 1500 ms.
    // f: (240/1500 + 3×0.1) / 2 = 0.23; j: (1200/1500 + 3×0.3) / 2 = 0.85.
    expect(heatOf(strongKey)).toBe(23)
    expect(heatOf(weakKey)).toBe(85)
    expect(heatOf(strongKey)).toBeLessThan(heatOf(weakKey))
  })

  it('dibuja el teclado de la distribución configurada', async () => {
    localStorage.setItem('st.settings', JSON.stringify({ layout: 'es' }))
    await saveProfile(makeProfile())

    await renderProgress()

    expect(screen.getByRole('img', { name: 'Tecla ç: sin datos' })).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Tecla }: sin datos' })).toBeNull()
  })

  it('muestra la racha y los logros con fecha local y los pendientes atenuados con candado', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 4, 20, 10, 0))
    try {
      await saveProfile(makeProfile({ stageId: 1 }))
      await persistResult(
        makeResult('reference', new Date(2026, 2, 12, 15), { wpm: 25, accuracy: 0.92 }),
      )
      await persistSession(makeSession('today', new Date(2026, 4, 20, 9)))
      await persistSession(makeSession('yesterday', new Date(2026, 4, 19, 12)))

      await renderProgress()

      const streakSection = screen
        .getByRole('heading', { name: 'Racha' })
        .closest('section') as HTMLElement
      expect(streakSection).toHaveTextContent('2 días seguidos')

      const earned = screen.getByText('20 PPM por primera vez').closest('li') as HTMLElement
      expect(earned).toHaveAttribute('data-earned', 'true')
      expect(earned).toHaveTextContent('12 de marzo')
      expect(earned.querySelector('svg')).not.toBeNull()

      const pending = screen.getByText('30 PPM por primera vez').closest('li') as HTMLElement
      expect(pending).toHaveAttribute('data-earned', 'false')
      expect(pending).toHaveTextContent('Pendiente')
      expect(pending.querySelector('svg')).not.toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
})
