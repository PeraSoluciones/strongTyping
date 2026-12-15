import type { Keystroke } from './capture'

export type KeyStat = {
  id: string
  emaLatency: number
  emaError: number
  samples: number
}

export type StatsMap = Record<string, KeyStat>

const EMA_ALPHA = 0.1
const MAX_LATENCY_MS = 3000
const MIN_SAMPLES = 5
const LOW_SAMPLE_WEAKNESS = 1.5
const ERROR_WEIGHT = 3

function isLetter(char: string): boolean {
  return /\p{L}/u.test(char)
}

function recordSample(
  stat: KeyStat | undefined,
  id: string,
  error: boolean,
  latencyMs: number | null,
): KeyStat {
  if (!stat) {
    return {
      id,
      emaLatency: latencyMs ?? 0,
      emaError: error ? 1 : 0,
      samples: 1,
    }
  }

  // emaLatency === 0 indica que aún no hubo una muestra de latencia; los errores no la inicializan.
  const emaLatency =
    latencyMs === null
      ? stat.emaLatency
      : stat.emaLatency === 0
        ? latencyMs
        : stat.emaLatency + EMA_ALPHA * (latencyMs - stat.emaLatency)

  return {
    id,
    emaLatency,
    emaError: stat.emaError + EMA_ALPHA * ((error ? 1 : 0) - stat.emaError),
    samples: stat.samples + 1,
  }
}

export function updateStats(map: StatsMap, strokes: Keystroke[]): StatsMap {
  const next: StatsMap = { ...map }
  let previousExpected: string | null = null

  for (const stroke of strokes) {
    const expected = stroke.expected.toLowerCase()
    const error = !stroke.correct
    // La primera pulsación de cada captura tiene latencia 0 (no hay tecla previa):
    // no es una muestra de latencia, aunque el sample y el error sí cuentan.
    const latencyMs =
      stroke.correct && stroke.latencyMs > 0 && stroke.latencyMs <= MAX_LATENCY_MS
        ? stroke.latencyMs
        : null

    next[expected] = recordSample(next[expected], expected, error, latencyMs)

    // El bigrama usa la letra esperada de la última posición completada correctamente.
    if (previousExpected !== null && isLetter(previousExpected) && isLetter(expected)) {
      const bigram = previousExpected + expected
      next[bigram] = recordSample(next[bigram], bigram, error, latencyMs)
    }

    if (stroke.correct) {
      previousExpected = expected
    }
  }

  return next
}

export function weakness(s: KeyStat, targetLatencyMs: number): number {
  if (s.samples < MIN_SAMPLES) {
    return LOW_SAMPLE_WEAKNESS
  }

  return s.emaLatency / Math.max(targetLatencyMs, 1) + ERROR_WEIGHT * s.emaError
}
