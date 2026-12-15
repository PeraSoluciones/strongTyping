import { act, fireEvent, render, screen, within } from '@testing-library/react'
import App from '../../App'
import { REFERENCE_TEXTS } from '../../content/reference'
import {
  addResult as persistResult,
  addSession as persistSession,
  clearAll,
  getProfile,
  getStats,
  listResults,
  listSessions,
  saveProfile,
  type Profile,
  type Result,
} from '../../data/db'

const FAKE_NOW = new Date(2026, 4, 20, 10, 0, 0)
const THIS_WEEK_REFERENCE_AT = new Date(2026, 4, 19, 12, 0, 0).toISOString()
const PROMPT_QUESTION = '¿Probamos sin mirar el teclado en pantalla?'
const SNOOZE_KEY = 'st.kbPromptSnoozeUntil'
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000
const SESSION_END_MESSAGE = 'Por hoy es suficiente. Volver mañana ayuda a fijar lo aprendido.'
const EXIT_PROMPT = '¿Salir? Lo que ya terminaste queda guardado.'

type ImmediateHost = { setImmediate?: (callback: () => void) => void }

function useSessionFakeTimers(): void {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'],
  })
  vi.setSystemTime(FAKE_NOW)
}

async function settle(): Promise<void> {
  const immediate = (globalThis as ImmediateHost).setImmediate
  await act(async () => {
    for (let i = 0; i < 40; i += 1) {
      await new Promise<void>((resolve) => {
        if (immediate !== undefined) {
          immediate(resolve)
        } else {
          Promise.resolve().then(resolve)
        }
      })
    }
  })
}

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    createdAt: '2026-05-01T12:00:00.000Z',
    route: 'aprender',
    stageId: 19,
    difficulty: 3,
    onboarded: true,
    ...overrides,
  }
}

function referenceResult(overrides: Partial<Result> = {}): Result {
  return {
    id: crypto.randomUUID(),
    kind: 'reference',
    at: THIS_WEEK_REFERENCE_AT,
    stageId: 19,
    wpm: 10,
    accuracy: 0.95,
    chars: 100,
    errors: 5,
    ...overrides,
  }
}

function press(key: string, timestamp: number): void {
  const event = new KeyboardEvent('keydown', {
    key,
    code: '',
    repeat: false,
    bubbles: true,
    cancelable: true,
  })
  Object.defineProperty(event, 'timeStamp', { value: timestamp })
  fireEvent(window, event)
}

function expected(): string {
  const live = document.querySelector('[aria-live="polite"]')
  const text = live?.textContent ?? ''
  return text === 'espacio' ? ' ' : text
}

function typeUntilSpace(minChars = 0): string[] {
  const typed: string[] = []
  for (let i = 0; i < 400; i += 1) {
    const char = expected()
    if (char.length === 0) {
      break
    }
    press(char, performance.now())
    typed.push(char)
    if (char === ' ' && typed.length >= minChars) {
      break
    }
  }
  return typed
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms)
  })
}

async function startAndFinishBlock(seconds: number, minChars = 0): Promise<string[]> {
  fireEvent.click(screen.getByRole('button', { name: 'Comenzar' }))
  const typed = typeUntilSpace(minChars)
  advance(seconds * 1000 + 100)
  await settle()
  return typed
}

function continueBlock(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
}

function countChars(counts: Map<string, number>, typed: string[]): void {
  for (const char of typed) {
    const key = char.toLowerCase()
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
}

function setVisibility(state: 'visible' | 'hidden'): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

async function renderSession(): Promise<void> {
  window.location.hash = '#/sesion'
  render(<App />)
  await settle()
}

describe('SessionRunner', () => {
  beforeEach(async () => {
    await clearAll()
    localStorage.clear()
    window.location.hash = '#/'
    Reflect.deleteProperty(document, 'visibilityState')
  })

  afterEach(() => {
    vi.useRealTimers()
    Reflect.deleteProperty(document, 'visibilityState')
  })

  it('muestra el primer bloque según el plan y comienza con Enter sobre el botón enfocado', async () => {
    await saveProfile(makeProfile({ route: 'aprender' }))
    await persistResult(referenceResult())
    useSessionFakeTimers()

    await renderSession()

    expect(screen.getByText('Paso 1 de 6 · Calentamiento')).toBeInTheDocument()
    const start = screen.getByRole('button', { name: 'Comenzar' })
    expect(start).toHaveFocus()

    fireEvent.keyDown(start, { key: 'Enter' })

    expect(document.querySelector('[aria-live="polite"]')).not.toBeNull()
    expect(screen.getByRole('progressbar', { name: 'Avance del ejercicio' })).toBeInTheDocument()
  })

  it('antepone la referencia semanal, rota los textos y no alimenta las estadísticas', async () => {
    await saveProfile(makeProfile({ route: 'tacto', stageId: 19 }))
    await persistResult(
      referenceResult({
        id: 'ref-1',
        at: '2026-04-01T15:00:00.000Z',
        wpm: 8,
      }),
    )
    await persistResult(
      referenceResult({
        id: 'ref-2',
        at: '2026-04-15T15:00:00.000Z',
        wpm: 9,
      }),
    )
    useSessionFakeTimers()

    await renderSession()

    expect(screen.getByText('Paso 1 de 7 · Prueba de referencia')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Comenzar' }))
    expect(document.querySelector('.typing-line__window')?.textContent).toBe(
      REFERENCE_TEXTS[2].slice(0, 40),
    )

    const typed = typeUntilSpace()
    expect(typed.join('')).toBe('leer ')
    advance(60 * 1000 + 100)
    await settle()

    expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument()
    const refs = (await listResults()).filter((result) => result.kind === 'reference')
    expect(refs).toHaveLength(3)
    expect(refs[2]).toMatchObject({
      kind: 'reference',
      stageId: 19,
      wpm: 1,
      accuracy: 1,
      chars: 5,
      errors: 0,
    })
    expect(await getStats()).toEqual({})
    expect(await getProfile()).toMatchObject({ stageId: 19, difficulty: 3 })
  })

  it('completa una sesión de ruta tacto: guarda bloques, stats, perfil, resumen y logros nuevos', async () => {
    const seededReference = referenceResult({ stageId: 19 })
    await saveProfile(makeProfile({ route: 'tacto', stageId: 19 }))
    await persistResult(seededReference)
    for (let day = 14; day <= 19; day += 1) {
      await persistSession({
        id: `s-${day}`,
        at: new Date(2026, 4, day, 9, 0, 0).toISOString(),
        completed: true,
      })
    }
    useSessionFakeTimers()

    await renderSession()
    expect(screen.getByText('Paso 1 de 6 · Calentamiento')).toBeInTheDocument()
    const typedCounts = new Map<string, number>()

    const warmup = await startAndFinishBlock(60)
    countChars(typedCounts, warmup)
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salir de la sesión' })).toBeInTheDocument()
    continueBlock()

    expect(screen.getByText('Paso 2 de 6 · Práctica de tus teclas débiles')).toBeInTheDocument()
    const adaptiveOne = await startAndFinishBlock(180)
    countChars(typedCounts, adaptiveOne)
    expect(await getProfile()).toMatchObject({ stageId: 19, difficulty: 4 })
    continueBlock()

    expect(screen.getByText('Paso 3 de 6 · Práctica de tus teclas débiles')).toBeInTheDocument()
    const adaptiveTwo = await startAndFinishBlock(180)
    countChars(typedCounts, adaptiveTwo)
    expect(await getProfile()).toMatchObject({ stageId: 19, difficulty: 5 })
    continueBlock()

    expect(screen.getByText('Paso 4 de 6 · Pausa')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salir de la sesión' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Saltar pausa' }))
    expect(screen.getByText('Paso 5 de 6 · Práctica de texto real')).toBeInTheDocument()

    const real = await startAndFinishBlock(180)
    countChars(typedCounts, real)
    continueBlock()
    expect(screen.getByText('Paso 6 de 6 · Mini-prueba')).toBeInTheDocument()

    const mini = await startAndFinishBlock(60)
    countChars(typedCounts, mini)
    const miniWpm = screen.getByText(/^\d+(\.\d+)? PPM$/).textContent ?? ''
    continueBlock()
    await settle()

    expect(screen.getByRole('heading', { name: 'Sesión completada' })).toBeInTheDocument()
    expect(screen.getByText(SESSION_END_MESSAGE)).toBeInTheDocument()
    const pointMetric = screen.getByText('Punto del día').closest('div')
    expect(pointMetric).toHaveTextContent(miniWpm)
    expect(screen.getByText('Racha').closest('div')).toHaveTextContent('7 días')
    const achievementsSection = screen.getByRole('heading', { name: 'Logros nuevos' }).parentElement
    expect(achievementsSection).not.toBeNull()
    expect(
      within(achievementsSection as HTMLElement).getByText('7 días seguidos'),
    ).toBeInTheDocument()
    expect(
      within(achievementsSection as HTMLElement).queryByText('20 PPM por primera vez'),
    ).toBeNull()

    const sessions = await listSessions()
    expect(sessions).toHaveLength(7)
    expect(sessions[sessions.length - 1].completed).toBe(true)
    const sessionResults = (await listResults()).filter(
      (result) => result.id !== seededReference.id,
    )
    expect(sessionResults.map((result) => result.kind)).toEqual([
      'warmup',
      'adaptive',
      'adaptive',
      'real',
      'mini',
    ])
    expect(sessionResults.every((result) => result.stageId === 19)).toBe(true)
    const stats = await getStats()
    for (const [char, count] of typedCounts) {
      expect(stats[char]?.samples, `samples de «${char}»`).toBe(count)
    }

    const homeButton = screen.getByRole('button', { name: 'Volver al inicio' })
    expect(homeButton).toHaveFocus()
    fireEvent.keyDown(homeButton, { key: 'Enter' })
    expect(window.location.hash).toBe('#/')
    expect(screen.getByRole('button', { name: 'Practicar otra vez' })).toBeInTheDocument()
    expect(screen.getByText(SESSION_END_MESSAGE)).toBeInTheDocument()
  })

  it('en ruta acelerada supera la prueba de salto y sigue con la lección de la nueva etapa', async () => {
    await saveProfile(makeProfile({ route: 'acelerada', stageId: 1 }))
    await persistResult(referenceResult({ stageId: 1 }))
    useSessionFakeTimers()

    await renderSession()
    expect(screen.getByText('Paso 1 de 7 · Calentamiento')).toBeInTheDocument()
    await startAndFinishBlock(60)
    continueBlock()

    expect(screen.getByText('Paso 2 de 7 · Prueba de salto')).toBeInTheDocument()
    expect(screen.getByText('Etapa actual: Fila central: f, j')).toBeInTheDocument()
    expect(
      screen.getByText('Para pasar de etapa: al menos 8 PPM y 92 % de precisión.'),
    ).toBeInTheDocument()
    const skipTyped = await startAndFinishBlock(30, 22)
    expect(skipTyped.length).toBeGreaterThanOrEqual(22)

    expect(screen.getByText('Nueva etapa: Fila central: d, k')).toBeInTheDocument()
    expect(screen.getByText('Teclas nuevas: d k')).toBeInTheDocument()
    expect(screen.getByText('Superaste la prueba de salto.')).toBeInTheDocument()
    expect(screen.queryByText(PROMPT_QUESTION)).toBeNull()
    expect(await getProfile()).toMatchObject({ stageId: 2, difficulty: 3 })
    const skipResult = (await listResults()).find((result) => result.kind === 'skip')
    expect(skipResult).toMatchObject({ kind: 'skip', stageId: 1 })
    expect(skipResult?.wpm).toBeGreaterThanOrEqual(8)
    expect(skipResult?.accuracy).toBe(1)

    continueBlock()
    expect(screen.getByText('Paso 3 de 7 · Lección')).toBeInTheDocument()
    expect(screen.getByText('Etapa actual: Fila central: d, k')).toBeInTheDocument()
    expect(screen.getByText('Teclas de esta etapa: d k')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Comenzar' }))
    const lessonWindow = document.querySelector('.typing-line__window')?.textContent ?? ''
    expect(lessonWindow).toMatch(/^[dfjk ]+$/)
    expect(lessonWindow).toMatch(/[dk]/)
  })

  it('tras subir de etapa muestra la nueva etapa y ofrece ocultar el teclado; "No, gracias" lo silencia 7 días', async () => {
    await saveProfile(makeProfile({ route: 'aprender', stageId: 1 }))
    await persistResult(referenceResult({ stageId: 1 }))
    useSessionFakeTimers()

    await renderSession()
    await startAndFinishBlock(60)
    continueBlock()

    expect(screen.getByText('Paso 2 de 6 · Lección')).toBeInTheDocument()
    expect(screen.getByText('Etapa actual: Fila central: f, j')).toBeInTheDocument()
    const lessonTyped = await startAndFinishBlock(180, 125)
    expect(lessonTyped.length).toBeGreaterThanOrEqual(125)

    expect(screen.getByText('Nueva etapa: Fila central: d, k')).toBeInTheDocument()
    expect(screen.getByText('Teclas nuevas: d k')).toBeInTheDocument()
    expect(screen.getByText('Lección superada.')).toBeInTheDocument()
    expect(screen.getByText(PROMPT_QUESTION)).toBeInTheDocument()
    expect(await getProfile()).toMatchObject({ stageId: 2, difficulty: 3 })
    const lessonResult = (await listResults()).find((result) => result.kind === 'lesson')
    expect(lessonResult).toMatchObject({ kind: 'lesson', stageId: 1 })
    expect(lessonResult?.wpm).toBeGreaterThanOrEqual(8)

    const now = Date.now()
    fireEvent.click(screen.getByRole('button', { name: 'No, gracias' }))
    expect(screen.queryByText(PROMPT_QUESTION)).toBeNull()
    expect(Number(localStorage.getItem(SNOOZE_KEY))).toBe(now + SEVEN_DAYS_MS)
    const storedSettings = JSON.parse(localStorage.getItem('st.settings') ?? '{}') as {
      showKeyboard?: boolean
    }
    expect(storedSettings.showKeyboard).toBe(true)
  })

  it('ofrece «Salir de la sesión» con confirmación en cada bloque y vuelve a Inicio sin registrar sesión completada', async () => {
    await saveProfile(makeProfile({ route: 'aprender', stageId: 19 }))
    await persistResult(referenceResult())
    useSessionFakeTimers()

    await renderSession()
    expect(screen.getByText('Paso 1 de 6 · Calentamiento')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Salir de la sesión' }))
    expect(screen.getByText(EXIT_PROMPT)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByText(EXIT_PROMPT)).toBeNull()
    expect(screen.getByText('Paso 1 de 6 · Calentamiento')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Comenzar' }))
    expect(screen.getByRole('button', { name: 'Salir de la sesión' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Salir de la sesión' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sí, salir' }))

    await settle()
    expect(window.location.hash).toBe('#/')
    expect(screen.getByRole('button', { name: 'Empezar sesión de hoy' })).toBeInTheDocument()
    expect(await listSessions()).toEqual([])
    expect(await listResults()).toHaveLength(1)
  })

  it('al cancelar la salida durante un ejercicio la escritura continúa con normalidad', async () => {
    await saveProfile(makeProfile({ route: 'aprender', stageId: 19 }))
    await persistResult(referenceResult())
    useSessionFakeTimers()

    await renderSession()
    fireEvent.click(screen.getByRole('button', { name: 'Comenzar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salir de la sesión' }))
    expect(screen.getByText(EXIT_PROMPT)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    const typed = typeUntilSpace(2)
    advance(60 * 1000 + 100)
    await settle()

    expect(typed.length).toBeGreaterThanOrEqual(2)
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument()
    const warmup = (await listResults()).find((result) => result.kind === 'warmup')
    expect(warmup).toMatchObject({ kind: 'warmup', accuracy: 1, chars: typed.length })
  })

  it('permite salir de un bloque iniciado sin escribir nada', async () => {
    await saveProfile(makeProfile({ route: 'aprender', stageId: 19 }))
    await persistResult(referenceResult())
    useSessionFakeTimers()

    await renderSession()
    fireEvent.click(screen.getByRole('button', { name: 'Comenzar' }))
    expect(document.querySelector('[aria-live="polite"]')).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Salir de la sesión' }))
    expect(screen.getByText(EXIT_PROMPT)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sí, salir' }))

    await settle()
    expect(window.location.hash).toBe('#/')
    expect(screen.getByRole('button', { name: 'Empezar sesión de hoy' })).toBeInTheDocument()
    expect(await listSessions()).toEqual([])
    const results = await listResults()
    expect(results).toHaveLength(1)
    expect(results[0].kind).toBe('reference')
  })

  it('pausa el bloque cuando la pestaña se oculta y el tiempo oculto no cuenta en el resultado', async () => {
    await saveProfile(makeProfile({ route: 'aprender', stageId: 19 }))
    await persistResult(referenceResult({ stageId: 19 }))
    useSessionFakeTimers()

    await renderSession()
    expect(screen.getByText('Paso 1 de 6 · Calentamiento')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Comenzar' }))

    const first = expected()
    press(first, 1000)
    let typedCount = 1

    setVisibility('hidden')
    const hiddenExpected = expected()
    press(hiddenExpected, 1500)
    expect(expected()).toBe(hiddenExpected)
    advance(10 * 1000)
    setVisibility('visible')

    for (let i = 0; i < 100; i += 1) {
      const char = expected()
      if (char === ' ') {
        press(' ', 71 * 1000)
        typedCount += 1
        break
      }
      press(char, 2000)
      typedCount += 1
    }

    await settle()

    expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument()
    const results = await listResults()
    const result = results.find((entry) => entry.kind === 'warmup')
    expect(result).toMatchObject({
      kind: 'warmup',
      stageId: 19,
      accuracy: 1,
      chars: typedCount,
      errors: 0,
    })
    expect(result?.wpm).toBe(Math.round((typedCount / 5) * 10) / 10)
  })
})
