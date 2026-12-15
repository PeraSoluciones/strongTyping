import { useCallback, useEffect, useRef, useState } from 'react'
import { applyKey, createCapture, type CaptureState, type Keystroke } from '../../domain/capture'
import { findKeyForChar, LAYOUTS } from '../../domain/layouts'
import { useSettings } from '../settings/SettingsContext'
import { Hands } from './Hands'
import { OnScreenKeyboard } from './OnScreenKeyboard'
import { TypingLine } from './TypingLine'

export type ExerciseResult = {
  strokes: Keystroke[]
  elapsedMs: number
}

export type ExerciseProps = {
  text: string
  durationSec?: number
  onDone: (result: ExerciseResult) => void
  paused?: boolean
  onNeedMore?: () => string
  hideKeyboard?: boolean
}

const NON_INTERCEPT_TAGS = new Set(['INPUT', 'TEXTAREA', 'BUTTON', 'SELECT'])
const TICK_MS = 100
const HARD_CAP_MS = 5000

const CLICK_DURATION_SEC = 0.03
const CLICK_FREQUENCY_HZ = 620
const CLICK_GAIN = 0.05
const CLICK_MIN_GAIN = 0.0001

type AudioContextConstructor = new () => AudioContext

let clickContext: AudioContext | null = null

function audioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') {
    return null
  }
  const candidate = window as Window & {
    AudioContext?: AudioContextConstructor
    webkitAudioContext?: AudioContextConstructor
  }
  return candidate.AudioContext ?? candidate.webkitAudioContext ?? null
}

// Click suave, creado en la primera pulsación para no abrir audio antes de tiempo.
function playKeyClick(): void {
  const Constructor = audioContextConstructor()
  if (Constructor === null) {
    return
  }
  try {
    if (clickContext === null) {
      clickContext = new Constructor()
    }
    const context = clickContext
    if (context.state === 'suspended') {
      void context.resume().catch(() => {})
    }
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'triangle'
    oscillator.frequency.value = CLICK_FREQUENCY_HZ
    gain.gain.setValueAtTime(CLICK_GAIN, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(
      CLICK_MIN_GAIN,
      context.currentTime + CLICK_DURATION_SEC,
    )
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start()
    oscillator.stop(context.currentTime + CLICK_DURATION_SEC)
  } catch {
    // Sin WebAudio el ejercicio sigue funcionando igual.
  }
}

function isFormControl(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }

  return NON_INTERCEPT_TAGS.has(target.tagName) || target.isContentEditable
}

function isInterceptableKey(key: string): boolean {
  return key.length === 1 || key === 'Dead'
}

function isAtWordBoundary(state: CaptureState): boolean {
  if (state.index >= state.text.length) {
    return true
  }

  return state.index > 0 && state.text[state.index - 1] === ' '
}

function elapsedFromStrokes(state: CaptureState, pausedMs: number): number {
  if (state.startedAt === null || state.lastT === null) {
    return 0
  }

  return Math.max(0, state.lastT - state.startedAt - pausedMs)
}

export function Exercise({
  text,
  durationSec,
  onDone,
  paused = false,
  onNeedMore,
  hideKeyboard = false,
}: ExerciseProps) {
  const { settings } = useSettings()
  const durationMs = durationSec !== undefined ? durationSec * 1000 : null

  const [capture, setCapture] = useState<CaptureState>(() => createCapture(text))
  const [elapsedRatio, setElapsedRatio] = useState(0)

  const captureRef = useRef(capture)
  const textRef = useRef(text)
  const onDoneRef = useRef(onDone)
  const onNeedMoreRef = useRef(onNeedMore)
  const doneRef = useRef(false)
  const timeUpRef = useRef(false)
  const pausedMsRef = useRef(0)
  const pauseStartedAtRef = useRef<number | null>(null)
  const startedWallRef = useRef<number | null>(null)

  useEffect(() => {
    onDoneRef.current = onDone
    onNeedMoreRef.current = onNeedMore
  }, [onDone, onNeedMore])

  useEffect(() => {
    if (textRef.current === text) {
      return
    }
    textRef.current = text
    const fresh = createCapture(text)
    captureRef.current = fresh
    setCapture(fresh)
    setElapsedRatio(0)
    doneRef.current = false
    timeUpRef.current = false
    pausedMsRef.current = 0
    pauseStartedAtRef.current = null
    startedWallRef.current = null
  }, [text])

  // El tiempo en pausa no cuenta para la duración ni para el PPM.
  useEffect(() => {
    if (paused) {
      if (pauseStartedAtRef.current === null) {
        pauseStartedAtRef.current = performance.now()
      }
      return
    }
    if (pauseStartedAtRef.current !== null) {
      if (captureRef.current.startedAt !== null) {
        pausedMsRef.current += performance.now() - pauseStartedAtRef.current
      }
      pauseStartedAtRef.current = null
    }
  }, [paused])

  const commit = useCallback((next: CaptureState) => {
    captureRef.current = next
    setCapture(next)
  }, [])

  const finish = useCallback((state: CaptureState, elapsedOverride?: number) => {
    if (doneRef.current) {
      return
    }
    doneRef.current = true
    const elapsedMs = elapsedOverride ?? elapsedFromStrokes(state, pausedMsRef.current)
    onDoneRef.current({ strokes: state.strokes, elapsedMs })
  }, [])

  useEffect(() => {
    if (paused) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || doneRef.current) {
        return
      }
      if (isFormControl(event.target) || isFormControl(document.activeElement)) {
        return
      }
      if (!isInterceptableKey(event.key)) {
        return
      }
      event.preventDefault()

      const current = captureRef.current
      let next = applyKey(current, {
        key: event.key,
        code: event.code,
        t: event.timeStamp,
      })
      if (next === current) {
        return
      }

      if (settings.keySound && next.strokes.length > current.strokes.length) {
        const lastStroke = next.strokes[next.strokes.length - 1]
        if (lastStroke.correct) {
          playKeyClick()
        }
      }

      if (next.startedAt !== null && startedWallRef.current === null) {
        startedWallRef.current = performance.now()
      }

      if (durationMs === null) {
        commit(next)
        if (next.done) {
          finish(next)
        }
        return
      }

      const elapsedAtKey = elapsedFromStrokes(next, pausedMsRef.current)
      const timeReached = timeUpRef.current || elapsedAtKey >= durationMs

      if (next.done) {
        if (!timeReached) {
          const more = onNeedMoreRef.current?.() ?? ''
          if (more.length > 0) {
            next = { ...next, text: next.text + more, done: false }
          }
        }
        if (next.done) {
          commit(next)
          finish(next, timeReached ? Math.max(elapsedAtKey, durationMs) : undefined)
          return
        }
      }

      commit(next)

      if (timeReached) {
        timeUpRef.current = true
        setElapsedRatio(1)
        if (isAtWordBoundary(next)) {
          finish(next, Math.max(elapsedAtKey, durationMs))
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [paused, durationMs, commit, finish, settings.keySound])

  useEffect(() => {
    if (durationMs === null || paused || capture.startedAt === null || doneRef.current) {
      return
    }

    const tick = () => {
      if (doneRef.current) {
        return
      }
      const startedWall = startedWallRef.current
      if (startedWall === null) {
        return
      }

      const activeElapsed = performance.now() - startedWall - pausedMsRef.current
      const state = captureRef.current
      setElapsedRatio(Math.min(1, Math.max(0, activeElapsed / durationMs)))

      // Si el usuario se queda a mitad de palabra, el bloque termina igualmente al superar el tope.
      if (activeElapsed >= durationMs + HARD_CAP_MS) {
        timeUpRef.current = true
        finish(state, Math.max(activeElapsed, durationMs))
        return
      }

      if (activeElapsed >= durationMs) {
        timeUpRef.current = true
        if (isAtWordBoundary(state)) {
          const elapsedAtKey = elapsedFromStrokes(state, pausedMsRef.current)
          finish(state, Math.max(elapsedAtKey, durationMs))
        }
      }
    }

    const intervalId = window.setInterval(tick, TICK_MS)
    return () => window.clearInterval(intervalId)
  }, [durationMs, paused, capture.startedAt, finish])

  const expected = capture.index < capture.text.length ? capture.text[capture.index] : undefined
  const keys = LAYOUTS[settings.layout]
  const match = expected !== undefined ? findKeyForChar(keys, expected) : undefined
  const activeFinger = match?.key.finger

  const progress =
    durationMs === null
      ? capture.text.length === 0
        ? 100
        : Math.min(100, Math.round((capture.index / capture.text.length) * 100))
      : Math.min(100, Math.round(elapsedRatio * 100))

  return (
    <section className="exercise" aria-label="Práctica de mecanografía">
      <TypingLine text={capture.text} index={capture.index} error={capture.errorAtIndex} />
      <div
        className="exercise__progress"
        role="progressbar"
        aria-label="Avance del ejercicio"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
      >
        <div className="exercise__progress-fill" style={{ width: `${progress}%` }} />
      </div>
      {capture.layoutWarning && (
        <p className="exercise__warning" role="status">
          Parece que el teclado de tu computador está en otra distribución. Revisa la
          configuración de idioma del sistema.
        </p>
      )}
      <div className="exercise__guides">
        {!hideKeyboard && settings.showKeyboard && (
          <OnScreenKeyboard layout={settings.layout} nextChar={expected} />
        )}
        {!hideKeyboard && settings.showHands && <Hands finger={activeFinger} />}
      </div>
    </section>
  )
}
