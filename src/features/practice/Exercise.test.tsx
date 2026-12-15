import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { DEFAULT_SETTINGS, SettingsProvider, type Settings } from '../settings/SettingsContext'
import { Exercise, type ExerciseProps, type ExerciseResult } from './Exercise'

const WARNING_TEXT =
  'Parece que el teclado de tu computador está en otra distribución. Revisa la configuración de idioma del sistema.'

const FINGER_NAMES = [
  'Meñique izquierdo',
  'Anular izquierdo',
  'Medio izquierdo',
  'Índice izquierdo',
  'Índice derecho',
  'Medio derecho',
  'Anular derecho',
  'Meñique derecho',
  'Pulgar',
]

function storeSettings(patch: Partial<Settings> = {}): void {
  localStorage.setItem('st.settings', JSON.stringify({ ...DEFAULT_SETTINGS, ...patch }))
}

type OnDone = (result: ExerciseResult) => void

type ExerciseOptions = Omit<ExerciseProps, 'onDone'> & {
  onDone?: OnDone
}

function exerciseElement(props: ExerciseOptions) {
  const { onDone: givenOnDone, ...rest } = props
  const onDone = vi.fn<OnDone>(() => {})
  if (givenOnDone !== undefined) {
    onDone.mockImplementation(givenOnDone)
  }
  return {
    onDone,
    element: (
      <SettingsProvider>
        <Exercise {...rest} onDone={onDone} />
      </SettingsProvider>
    ),
  }
}

function renderExercise(props: ExerciseOptions) {
  const { onDone, element } = exerciseElement(props)
  const view = render(element)
  return { ...view, onDone }
}

function rerenderExercise(
  view: ReturnType<typeof render>,
  props: ExerciseOptions & { onDone: (result: ExerciseResult) => void },
): void {
  view.rerender(exerciseElement(props).element)
}

type PressOptions = {
  t?: number
  code?: string
  repeat?: boolean
  target?: Window | HTMLElement
}

function press(key: string, options: PressOptions = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key,
    code: options.code ?? '',
    repeat: options.repeat ?? false,
    bubbles: true,
    cancelable: true,
  })
  if (options.t !== undefined) {
    Object.defineProperty(event, 'timeStamp', { value: options.t })
  }
  fireEvent(options.target ?? window, event)
  return event
}

function keyboard(): HTMLElement {
  return screen.getByRole('group', { name: 'Teclado en pantalla' })
}

function hands(): SVGElement {
  return document.querySelector('svg.hands') as SVGElement
}

beforeEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.style.removeProperty('--practice-size')
  document.documentElement.style.removeProperty('--font-scale')
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Exercise', () => {
  it('marca el carácter actual como error sin avanzar y llama onDone con todas las pulsaciones', () => {
    const view = renderExercise({ text: 'fj' })

    expect(keyboard()).toBeInTheDocument()
    expect(hands()).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'd' })
    const errorChar = view.container.querySelector('[data-state="error"]')
    expect(errorChar).not.toBeNull()
    expect(errorChar).toHaveTextContent('f')

    fireEvent.keyDown(window, { key: 'f' })
    expect(view.container.querySelector('[data-state="error"]')).toBeNull()
    expect(view.container.querySelector('[data-state="current"]')).toHaveTextContent('j')

    fireEvent.keyDown(window, { key: 'j' })
    expect(view.onDone).toHaveBeenCalledTimes(1)
    const result = view.onDone.mock.calls[0][0]
    expect(result.strokes).toHaveLength(3)
    expect(result.strokes.map((stroke) => [stroke.expected, stroke.typed, stroke.correct])).toEqual([
      ['f', 'd', false],
      ['f', 'f', true],
      ['j', 'j', true],
    ])
    expect(result.elapsedMs).toBeGreaterThanOrEqual(0)

    fireEvent.keyDown(window, { key: 'd' })
    expect(view.onDone).toHaveBeenCalledTimes(1)
  })

  it('oculta el teclado en pantalla cuando showKeyboard está desactivado', () => {
    storeSettings({ showKeyboard: false })
    renderExercise({ text: 'fj' })

    expect(screen.queryByRole('group', { name: 'Teclado en pantalla' })).toBeNull()
    expect(hands()).toBeInTheDocument()
  })

  it('oculta las manos cuando showHands está desactivado', () => {
    storeSettings({ showHands: false })
    renderExercise({ text: 'fj' })

    expect(keyboard()).toBeInTheDocument()
    expect(document.querySelector('svg.hands')).toBeNull()
  })

  it('oculta el teclado en pantalla y las manos cuando hideKeyboard está activo', () => {
    renderExercise({ text: 'fj', hideKeyboard: true })

    expect(screen.queryByRole('group', { name: 'Teclado en pantalla' })).toBeNull()
    expect(document.querySelector('svg.hands')).toBeNull()
  })

  it('no avanza el cursor con errores repetidos y registra cada pulsación', () => {
    const view = renderExercise({ text: 'f' })

    press('d')
    press('x')

    expect(view.container.querySelector('[data-state="error"]')).toHaveTextContent('f')
    expect(view.container.querySelector('[data-state="done"]')).toBeNull()

    press('f')
    expect(view.onDone).toHaveBeenCalledTimes(1)
    expect(view.onDone.mock.calls[0][0].strokes).toHaveLength(3)
  })

  it('ignora los eventos repetidos (repeat)', () => {
    const view = renderExercise({ text: 'f' })

    press('d', { repeat: true })
    expect(view.container.querySelector('[data-state="error"]')).toBeNull()

    press('f', { repeat: true })
    expect(view.onDone).not.toHaveBeenCalled()
    expect(view.container.querySelector('[data-state="current"]')).toHaveTextContent('f')

    press('f')
    expect(view.onDone).toHaveBeenCalledTimes(1)
    expect(view.onDone.mock.calls[0][0].strokes).toHaveLength(1)
  })

  it('ignora las teclas mientras está en pausa', () => {
    const view = renderExercise({ text: 'fj' })

    rerenderExercise(view, { text: 'fj', onDone: view.onDone, paused: true })
    press('d')
    expect(view.container.querySelector('[data-state="error"]')).toBeNull()
    press('f')
    expect(view.container.querySelector('[data-state="done"]')).toBeNull()

    rerenderExercise(view, { text: 'fj', onDone: view.onDone, paused: false })
    press('f')
    expect(view.container.querySelector('[data-state="current"]')).toHaveTextContent('j')
    press('j')
    expect(view.onDone).toHaveBeenCalledTimes(1)
    expect(view.onDone.mock.calls[0][0].strokes).toHaveLength(2)
  })

  it('no intercepta teclas cuando el foco está en un campo de texto o un botón', () => {
    const view = renderExercise({ text: 'fj' })
    const input = document.createElement('input')
    const button = document.createElement('button')
    document.body.append(input, button)

    input.focus()
    const inputEvent = press('f', { target: input })
    expect(inputEvent.defaultPrevented).toBe(false)
    expect(view.container.querySelector('[data-state="done"]')).toBeNull()
    expect(view.container.querySelector('[data-state="error"]')).toBeNull()

    button.focus()
    const buttonEvent = press('j', { target: button })
    expect(buttonEvent.defaultPrevented).toBe(false)
    expect(view.container.querySelector('[data-state="done"]')).toBeNull()
    expect(view.container.querySelector('[data-state="error"]')).toBeNull()

    input.remove()
    button.remove()
  })

  it('previene el comportamiento por defecto de imprimibles, espacio, apóstrofo y Dead, y no de otras teclas', () => {
    renderExercise({ text: 'fj' })

    for (const key of ['f', ' ', "'", 'Dead']) {
      expect(press(key).defaultPrevented).toBe(true)
    }
    for (const key of ['Tab', 'Enter', 'Shift', 'Backspace', 'ArrowLeft']) {
      expect(press(key).defaultPrevented).toBe(false)
    }
  })

  it('trata la tecla muerta como pulsación válida en curso y no como error', () => {
    const view = renderExercise({ text: 'á' })

    const deadEvent = press('Dead', { code: 'BracketLeft' })
    expect(deadEvent.defaultPrevented).toBe(true)
    expect(view.container.querySelector('[data-state="error"]')).toBeNull()
    expect(view.container.querySelector('[data-state="current"]')).toHaveTextContent('á')

    press('á')
    expect(view.onDone).toHaveBeenCalledTimes(1)
    expect(view.onDone.mock.calls[0][0].strokes).toEqual([
      expect.objectContaining({ expected: 'á', typed: 'á', correct: true }),
    ])
  })

  it('muestra el aviso de distribución cuando el carácter sugiere otra distribución', () => {
    renderExercise({ text: 'ñ' })

    expect(screen.queryByText(WARNING_TEXT)).toBeNull()
    press(';')
    expect(screen.getByText(WARNING_TEXT)).toBeInTheDocument()
  })

  it('anuncia solo el carácter esperado en la región aria-live', () => {
    const view = renderExercise({ text: 'fj' })
    const live = view.container.querySelector('[aria-live="polite"]')

    expect(live).not.toBeNull()
    expect(live).toHaveTextContent('f')

    press('d')
    expect(live).toHaveTextContent('f')

    press('f')
    expect(live).toHaveTextContent('j')

    press('j')
    expect(live?.textContent).toBe('')
  })

  it('anuncia "espacio" cuando el carácter esperado es un espacio', () => {
    const view = renderExercise({ text: 'f ' })

    press('f')
    expect(view.container.querySelector('[aria-live="polite"]')).toHaveTextContent('espacio')
  })

  it('muestra una ventana de unos 40 caracteres centrada en el cursor', () => {
    const view = renderExercise({ text: 'a'.repeat(60) })
    const initialChars = Array.from(view.container.querySelectorAll('[data-state]'))
    expect(initialChars).toHaveLength(40)
    expect(initialChars[0]).toHaveAttribute('data-state', 'current')

    for (let i = 0; i < 25; i += 1) {
      press('a')
    }

    const chars = Array.from(view.container.querySelectorAll('[data-state]'))
    expect(chars).toHaveLength(40)
    expect(chars.findIndex((el) => el.getAttribute('data-state') === 'current')).toBe(20)
    expect(chars.filter((el) => el.getAttribute('data-state') === 'done')).toHaveLength(20)
  })

  it('actualiza la barra de avance por caracteres', () => {
    renderExercise({ text: 'fj' })
    const bar = screen.getByRole('progressbar', { name: 'Avance del ejercicio' })

    expect(bar).toHaveAttribute('aria-valuenow', '0')
    press('f')
    expect(bar).toHaveAttribute('aria-valuenow', '50')
    press('j')
    expect(bar).toHaveAttribute('aria-valuenow', '100')
  })

  it('reinicia la captura cuando cambia el texto', () => {
    const view = renderExercise({ text: 'fj' })
    press('f')
    expect(view.container.querySelector('[data-state="current"]')).toHaveTextContent('j')

    rerenderExercise(view, { text: 'ab', onDone: view.onDone })
    expect(view.container.querySelector('[data-state="current"]')).toHaveTextContent('a')
    expect(view.container.querySelector('[data-state="done"]')).toBeNull()

    press('a')
    press('b')
    expect(view.onDone).toHaveBeenCalledTimes(1)
    expect(view.onDone.mock.calls[0][0].strokes).toHaveLength(2)
  })
})

describe('Exercise con duración', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  it('usa el tiempo para la barra de avance y termina en el siguiente espacio al cumplirse', () => {
    const view = renderExercise({ text: 'a bc', durationSec: 1 })
    const bar = screen.getByRole('progressbar', { name: 'Avance del ejercicio' })
    expect(bar).toHaveAttribute('aria-valuenow', '0')

    press('a', { t: 1000 })
    expect(view.onDone).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(500)
    })
    expect(bar).toHaveAttribute('aria-valuenow', '50')

    act(() => {
      vi.advanceTimersByTime(600)
    })
    expect(view.onDone).not.toHaveBeenCalled()
    expect(bar).toHaveAttribute('aria-valuenow', '100')

    press(' ', { t: 3000 })
    expect(view.onDone).toHaveBeenCalledTimes(1)
    const result = view.onDone.mock.calls[0][0]
    expect(result.strokes).toHaveLength(2)
    expect(result.elapsedMs).toBeGreaterThanOrEqual(1000)
  })

  it('termina en el espacio en cuanto se cumple el tiempo', () => {
    const view = renderExercise({ text: 'ab cd', durationSec: 1 })

    press('a', { t: 1000 })
    press('b', { t: 1500 })
    expect(view.onDone).not.toHaveBeenCalled()

    press(' ', { t: 2000 })
    expect(view.onDone).toHaveBeenCalledTimes(1)
    const result = view.onDone.mock.calls[0][0]
    expect(result.strokes).toHaveLength(3)
    expect(result.elapsedMs).toBe(1000)
  })

  it('si el tiempo se cumple a mitad de palabra, espera al siguiente espacio', () => {
    const view = renderExercise({ text: 'ab cd', durationSec: 1 })

    press('a', { t: 1000 })
    press('b', { t: 2000 })
    expect(view.onDone).not.toHaveBeenCalled()

    press(' ', { t: 2100 })
    expect(view.onDone).toHaveBeenCalledTimes(1)
    const result = view.onDone.mock.calls[0][0]
    expect(result.strokes).toHaveLength(3)
    expect(result.elapsedMs).toBe(1100)
  })

  it('termina a mitad de palabra al superar 5 s extra de tiempo activo', () => {
    const view = renderExercise({ text: 'ab cd', durationSec: 1 })

    press('a', { t: 1000 })
    press('b', { t: 2000 })
    expect(view.onDone).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(5900)
    })
    expect(view.onDone).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(100)
    })
    expect(view.onDone).toHaveBeenCalledTimes(1)
    const result = view.onDone.mock.calls[0][0]
    expect(result.strokes).toHaveLength(2)
    expect(result.elapsedMs).toBe(6000)
  })

  it('pide más texto con onNeedMore cuando el texto se acaba antes del tiempo', () => {
    const onNeedMore = vi.fn((): string => '')
    onNeedMore.mockReturnValueOnce(' cd')
    const view = renderExercise({ text: 'ab', durationSec: 5, onNeedMore })

    press('a', { t: 1000 })
    press('b', { t: 1100 })
    expect(onNeedMore).toHaveBeenCalledTimes(1)
    expect(view.onDone).not.toHaveBeenCalled()
    expect(view.container.querySelector('[data-state="current"]')?.textContent).toBe(' ')

    press(' ', { t: 1200 })
    press('c', { t: 1300 })
    press('d', { t: 1400 })
    expect(onNeedMore).toHaveBeenCalledTimes(2)
    expect(view.onDone).toHaveBeenCalledTimes(1)
    expect(view.onDone.mock.calls[0][0].strokes).toHaveLength(5)
  })

  it('termina si se acaba el texto y no hay más disponible', () => {
    const view = renderExercise({ text: 'ab', durationSec: 5 })

    press('a', { t: 1000 })
    press('b', { t: 1100 })

    expect(view.onDone).toHaveBeenCalledTimes(1)
    expect(view.onDone.mock.calls[0][0].strokes).toHaveLength(2)
  })
})

describe('Teclado en pantalla', () => {
  it('resalta la siguiente tecla y el Shift de la mano opuesta para mayúsculas', () => {
    renderExercise({ text: 'F' })
    const leftKeyboard = keyboard()

    expect(leftKeyboard.querySelector('[data-code="KeyF"]')).toHaveAttribute(
      'data-highlight',
      'next',
    )
    expect(leftKeyboard.querySelector('[data-code="ShiftRight"]')).toHaveAttribute(
      'data-highlight',
      'shift',
    )
    expect(leftKeyboard.querySelector('[data-code="ShiftLeft"]')).not.toHaveAttribute('data-highlight')
  })

  it('resalta ShiftLeft cuando la mayúscula es de la mano derecha', () => {
    renderExercise({ text: 'J' })
    const rightKeyboard = keyboard()

    expect(rightKeyboard.querySelector('[data-code="KeyJ"]')).toHaveAttribute('data-highlight', 'next')
    expect(rightKeyboard.querySelector('[data-code="ShiftLeft"]')).toHaveAttribute(
      'data-highlight',
      'shift',
    )
    expect(rightKeyboard.querySelector('[data-code="ShiftRight"]')).not.toHaveAttribute(
      'data-highlight',
    )
  })

  it('resalta Shift junto a la tecla muerta para la diéresis ü en ambas distribuciones', () => {
    const view = renderExercise({ text: 'ü' })
    const latamKeyboard = keyboard()

    expect(latamKeyboard.querySelector('[data-code="KeyU"]')).toHaveAttribute('data-highlight', 'next')
    expect(latamKeyboard.querySelector('[data-code="BracketLeft"]')).toHaveAttribute(
      'data-highlight',
      'dead',
    )
    expect(latamKeyboard.querySelector('[data-code="ShiftLeft"]')).toHaveAttribute(
      'data-highlight',
      'shift',
    )
    expect(latamKeyboard.querySelector('[data-code="ShiftRight"]')).not.toHaveAttribute(
      'data-highlight',
    )
    view.unmount()

    storeSettings({ layout: 'es' })
    renderExercise({ text: 'ü' })
    const esKeyboard = keyboard()

    expect(esKeyboard.querySelector('[data-code="KeyU"]')).toHaveAttribute('data-highlight', 'next')
    expect(esKeyboard.querySelector('[data-code="Quote"]')).toHaveAttribute('data-highlight', 'dead')
    expect(esKeyboard.querySelector('[data-code="ShiftLeft"]')).toHaveAttribute(
      'data-highlight',
      'shift',
    )
  })

  it('resalta vocal y tecla muerta para vocales con tilde, sin Shift', () => {
    renderExercise({ text: 'á' })
    const accentedKeyboard = keyboard()

    expect(accentedKeyboard.querySelector('[data-code="KeyA"]')).toHaveAttribute(
      'data-highlight',
      'next',
    )
    expect(accentedKeyboard.querySelector('[data-code="BracketLeft"]')).toHaveAttribute(
      'data-highlight',
      'dead',
    )
    expect(accentedKeyboard.querySelector('[data-highlight="shift"]')).toBeNull()
  })

  it('muestra la leyenda de dedos y el nombre del dedo en cada tecla', () => {
    renderExercise({ text: 'fj' })
    const legend = screen.getByRole('list', { name: 'Colores por dedo' })

    for (const name of FINGER_NAMES) {
      expect(within(legend).getByText(name)).toBeInTheDocument()
    }

    const keyboardElement = keyboard()
    expect(keyboardElement.querySelector('[data-code="KeyF"]')).toHaveAttribute(
      'title',
      'Índice izquierdo',
    )
    expect(keyboardElement.querySelector('[data-code="Space"]')).toHaveAttribute('title', 'Pulgar')
    expect(keyboardElement.querySelector('[data-code="KeyF"]')).toHaveAttribute('data-finger', 'li')
  })
})

describe('Sonido de tecla', () => {
  it('suena solo en aciertos cuando keySound está activo y no suena en errores', () => {
    type FakeParam = {
      value: number
      setValueAtTime: ReturnType<typeof vi.fn>
      exponentialRampToValueAtTime: ReturnType<typeof vi.fn>
    }
    type FakeOscillator = {
      type: string
      frequency: FakeParam
      connect: ReturnType<typeof vi.fn>
      start: ReturnType<typeof vi.fn>
      stop: ReturnType<typeof vi.fn>
    }

    const contexts: { oscillators: FakeOscillator[]; gains: { gain: FakeParam }[] }[] = []

    class FakeAudioContext {
      state = 'running'
      currentTime = 0
      destination = {}
      oscillators: FakeOscillator[] = []
      gains: { gain: FakeParam }[] = []

      constructor() {
        contexts.push({ oscillators: this.oscillators, gains: this.gains })
      }

      createOscillator(): FakeOscillator {
        const frequency: FakeParam = {
          value: 0,
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        }
        const oscillator: FakeOscillator = {
          type: 'sine',
          frequency,
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        }
        this.oscillators.push(oscillator)
        return oscillator
      }

      createGain() {
        const gain: FakeParam = {
          value: 0,
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        }
        const node = { gain, connect: vi.fn() }
        this.gains.push(node)
        return node
      }

      resume() {
        return Promise.resolve()
      }
    }

    const original = (window as Window & { AudioContext?: unknown }).AudioContext
    Object.defineProperty(window, 'AudioContext', {
      value: FakeAudioContext,
      configurable: true,
      writable: true,
    })

    try {
      storeSettings({ keySound: false })
      const silent = renderExercise({ text: 'fj' })
      press('f')
      expect(contexts).toHaveLength(0)
      silent.unmount()

      localStorage.clear()
      storeSettings({ keySound: true })
      const view = renderExercise({ text: 'fj' })

      press('d')
      expect(contexts).toHaveLength(0)

      press('f')
      expect(contexts).toHaveLength(1)
      const context = contexts[0]
      expect(context.oscillators).toHaveLength(1)
      const first = context.oscillators[0]
      expect(first.type).toBe('triangle')
      expect(first.frequency.value).toBeGreaterThan(0)
      expect(first.start).toHaveBeenCalledTimes(1)
      expect(first.stop).toHaveBeenCalledTimes(1)
      expect(first.stop.mock.calls[0][0]).toBeGreaterThan(0)
      expect(context.gains[0].gain.setValueAtTime).toHaveBeenCalled()
      expect(context.gains[0].gain.exponentialRampToValueAtTime).toHaveBeenCalled()
      expect(context.gains[0].gain.setValueAtTime.mock.calls[0][0]).toBeLessThan(0.2)

      press('x')
      expect(context.oscillators).toHaveLength(1)

      press('j')
      expect(context.oscillators).toHaveLength(2)
      expect(contexts).toHaveLength(1)
      view.unmount()
    } finally {
      if (original === undefined) {
        delete (window as Window & { AudioContext?: unknown }).AudioContext
      } else {
        Object.defineProperty(window, 'AudioContext', {
          value: original,
          configurable: true,
          writable: true,
        })
      }
    }
  })
})

describe('Manos', () => {
  it('resalta el dedo que corresponde al siguiente carácter', () => {
    const view = renderExercise({ text: 'fj' })
    const leftHands = hands()

    expect(leftHands.querySelector('[data-finger="li"]')).toHaveAttribute('data-active', 'true')
    expect(leftHands.querySelector('[data-finger="ri"]')).not.toHaveAttribute('data-active')
    expect(screen.getByRole('img', { name: 'Manos guía: Índice izquierdo' })).toBeInTheDocument()

    press('f')
    const rightHands = hands()
    expect(rightHands.querySelector('[data-finger="ri"]')).toHaveAttribute('data-active', 'true')
    expect(rightHands.querySelector('[data-finger="li"]')).not.toHaveAttribute('data-active')
    expect(screen.getByRole('img', { name: 'Manos guía: Índice derecho' })).toBeInTheDocument()
    expect(view.container.querySelector('[data-state="current"]')).toHaveTextContent('j')
  })

  it('resalta ambos pulgares cuando el siguiente carácter es un espacio', () => {
    renderExercise({ text: ' ' })
    const thumbFingers = hands().querySelectorAll('[data-finger="thumb"][data-active="true"]')

    expect(thumbFingers).toHaveLength(2)
    expect(keyboard().querySelector('[data-code="Space"]')).toHaveAttribute(
      'data-highlight',
      'next',
    )
  })
})
