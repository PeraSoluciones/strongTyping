import type { Keystroke } from './capture'

export type MetricsSummary = {
  wpm: number
  accuracy: number
  chars: number
  errors: number
}

const MS_PER_MINUTE = 60_000

function countCorrect(strokes: Keystroke[]): number {
  return strokes.filter((stroke) => stroke.correct).length
}

export function wpm(strokes: Keystroke[], elapsedMs: number): number {
  if (elapsedMs <= 0) {
    return 0
  }

  const raw = countCorrect(strokes) / 5 / (elapsedMs / MS_PER_MINUTE)
  return Math.round(raw * 10) / 10
}

export function accuracy(strokes: Keystroke[]): number {
  if (strokes.length === 0) {
    return 1
  }

  return countCorrect(strokes) / strokes.length
}

export function summarize(strokes: Keystroke[], elapsedMs: number): MetricsSummary {
  const chars = countCorrect(strokes)

  return {
    wpm: wpm(strokes, elapsedMs),
    accuracy: accuracy(strokes),
    chars,
    errors: strokes.length - chars,
  }
}
