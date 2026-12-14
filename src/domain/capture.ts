export type KeyInput = {
  key: string
  code: string
  t: number
}

export type Keystroke = {
  expected: string
  typed: string
  correct: boolean
  latencyMs: number
  t: number
}

export type CaptureState = {
  text: string
  index: number
  strokes: Keystroke[]
  startedAt: number | null
  lastT: number | null
  deadAt: number | null
  errorAtIndex: boolean
  layoutWarning: boolean
  done: boolean
}

// ü comparte la tecla muerta de las tildes y también delata otra distribución.
const ACCENTED_VOWELS = new Set(['á', 'é', 'í', 'ó', 'ú', 'ü'])

function signalsOtherLayout(expected: string, typed: string): boolean {
  if (expected === 'ñ') {
    return typed === ';' || typed === '`'
  }

  if (ACCENTED_VOWELS.has(expected)) {
    return typed === '[' || typed === "'" || typed === '{'
  }

  return false
}

export function createCapture(text: string): CaptureState {
  return {
    text,
    index: 0,
    strokes: [],
    startedAt: null,
    lastT: null,
    deadAt: null,
    errorAtIndex: false,
    layoutWarning: false,
    done: text.length === 0,
  }
}

export function applyKey(state: CaptureState, input: KeyInput): CaptureState {
  if (state.done) {
    return state
  }

  if (input.key === 'Dead') {
    return state.deadAt === null ? { ...state, deadAt: input.t } : state
  }

  if (input.key.length !== 1) {
    return state
  }

  const expected = state.text[state.index]
  const typed = input.key
  const correct = typed === expected
  const latencyMs = input.t - (state.lastT ?? input.t)
  const stroke: Keystroke = { expected, typed, correct, latencyMs, t: input.t }
  const index = correct ? state.index + 1 : state.index

  return {
    ...state,
    index,
    strokes: [...state.strokes, stroke],
    startedAt: state.startedAt ?? input.t,
    lastT: input.t,
    deadAt: null,
    errorAtIndex: !correct,
    layoutWarning: state.layoutWarning || signalsOtherLayout(expected, typed),
    done: index === state.text.length,
  }
}
