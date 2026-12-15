import { fireEvent, render, screen } from '@testing-library/react'
import { STAGES } from '../../domain/curriculum'
import { DEFAULT_SETTINGS, SettingsProvider } from '../settings/SettingsContext'
import { BlockResult, type BlockResultProps } from './BlockResult'

const PROMPT_QUESTION = '¿Probamos sin mirar el teclado en pantalla?'
const SNOOZE_KEY = 'st.kbPromptSnoozeUntil'
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

function renderResult(overrides: Partial<BlockResultProps> = {}) {
  const onContinue = vi.fn()
  const props: BlockResultProps = {
    kind: 'lesson',
    summary: { wpm: 22.4, accuracy: 0.95, chars: 112, errors: 6 },
    onContinue,
    ...overrides,
  }
  render(
    <SettingsProvider>
      <BlockResult {...props} />
    </SettingsProvider>,
  )
  return { onContinue }
}

function promote() {
  return {
    event: 'stage-up' as const,
    newStage: STAGES[1],
  }
}

describe('BlockResult', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('muestra velocidad redondeada, precisión y el botón Continuar', () => {
    const { onContinue } = renderResult()

    expect(screen.getByText('22 PPM')).toBeInTheDocument()
    expect(screen.getByText('95 %')).toBeInTheDocument()
    expect(screen.getByText('Lección completada.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(onContinue).toHaveBeenCalledTimes(1)
  })

  it('muestra el mensaje sobrio de curso completo sin anunciar una etapa nueva', () => {
    renderResult({
      kind: 'lesson',
      event: 'course-complete',
      summary: { wpm: 14.6, accuracy: 0.96, chars: 140, errors: 5 },
    })

    expect(screen.getByText('Curso completo')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Terminaste el curso. Desde ahora tus sesiones se centran en tus teclas más lentas.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Nueva etapa/)).toBeNull()
    expect(screen.getByText('15 PPM')).toBeInTheDocument()
  })

  it('tras una etapa superada muestra la nueva etapa con sus teclas nuevas', () => {
    renderResult({ ...promote(), summary: { wpm: 30, accuracy: 0.97, chars: 150, errors: 4 } })

    expect(screen.getByText('Nueva etapa: Fila central: d, k')).toBeInTheDocument()
    expect(screen.getByText('Teclas nuevas: d k')).toBeInTheDocument()
    expect(screen.getByText('Lección superada.')).toBeInTheDocument()
  })

  it('tras una prueba de salto superada muestra la nueva etapa y un mensaje sobrio', () => {
    renderResult({
      kind: 'skip',
      event: 'skipped',
      newStage: STAGES[1],
      summary: { wpm: 12, accuracy: 0.94, chars: 60, errors: 3 },
    })

    expect(screen.getByText('Nueva etapa: Fila central: d, k')).toBeInTheDocument()
    expect(screen.getByText('Superaste la prueba de salto.')).toBeInTheDocument()
  })

  it('no muestra "Nueva etapa" cuando no hubo cambio de etapa', () => {
    renderResult({ kind: 'mini', summary: { wpm: 18, accuracy: 0.98, chars: 90, errors: 2 } })

    expect(screen.queryByText(/Nueva etapa/)).toBeNull()
    expect(screen.getByText('Mini-prueba guardada.')).toBeInTheDocument()
  })

  it('ofrece probar sin teclado tras subir de etapa con 95 % o más de precisión', () => {
    renderResult(promote())

    expect(screen.getByText(PROMPT_QUESTION)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sí' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'No, gracias' })).toBeInTheDocument()
  })

  it('al pulsar "Sí" oculta el teclado en pantalla y retira la pregunta', () => {
    renderResult(promote())

    fireEvent.click(screen.getByRole('button', { name: 'Sí' }))

    expect(screen.queryByText(PROMPT_QUESTION)).toBeNull()
    const stored = JSON.parse(localStorage.getItem('st.settings') ?? '{}') as {
      showKeyboard?: boolean
    }
    expect(stored.showKeyboard).toBe(false)
  })

  it('"No, gracias" guarda el silencio de 7 días y retira la pregunta', () => {
    vi.useFakeTimers()
    const now = new Date(2026, 4, 20, 10, 0, 0)
    vi.setSystemTime(now)
    renderResult(promote())

    fireEvent.click(screen.getByRole('button', { name: 'No, gracias' }))

    expect(Number(localStorage.getItem(SNOOZE_KEY))).toBe(now.getTime() + SEVEN_DAYS_MS)
    expect(screen.queryByText(PROMPT_QUESTION)).toBeNull()
  })

  it('respeta el silencio activo de 7 días', () => {
    vi.useFakeTimers()
    const now = new Date(2026, 4, 20, 10, 0, 0)
    vi.setSystemTime(now)
    localStorage.setItem(SNOOZE_KEY, String(now.getTime() + 1000))

    renderResult(promote())

    expect(screen.queryByText(PROMPT_QUESTION)).toBeNull()
  })

  it('vuelve a preguntar cuando el silencio ya venció', () => {
    vi.useFakeTimers()
    const now = new Date(2026, 4, 20, 10, 0, 0)
    vi.setSystemTime(now)
    localStorage.setItem(SNOOZE_KEY, String(now.getTime() - 1))

    renderResult(promote())

    expect(screen.getByText(PROMPT_QUESTION)).toBeInTheDocument()
  })

  it('no pregunta si la precisión es menor que 0.95, si no hubo stage-up o si el teclado ya está oculto', () => {
    renderResult({ ...promote(), summary: { wpm: 30, accuracy: 0.94, chars: 150, errors: 9 } })
    expect(screen.queryByText(PROMPT_QUESTION)).toBeNull()

    localStorage.clear()
    renderResult({ event: 'skipped', newStage: STAGES[1] })
    expect(screen.queryAllByText(PROMPT_QUESTION)).toHaveLength(0)

    localStorage.clear()
    localStorage.setItem(
      'st.settings',
      JSON.stringify({ ...DEFAULT_SETTINGS, showKeyboard: false }),
    )
    renderResult(promote())
    expect(screen.queryAllByText(PROMPT_QUESTION)).toHaveLength(0)
  })
})
