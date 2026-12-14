import type { Keystroke } from './capture'
import { accuracy, summarize, wpm } from './metrics'

function stroke(correct: boolean, latencyMs = 0): Keystroke {
  return {
    expected: 'a',
    typed: correct ? 'a' : '#',
    correct,
    latencyMs,
    t: 0,
  }
}

function strokes(count: number, correct = true): Keystroke[] {
  return Array.from({ length: count }, () => stroke(correct))
}

describe('wpm', () => {
  it('calcula correctos/5 por minuto', () => {
    expect(wpm(strokes(10), 12_000)).toBe(10)
  })

  it('redondea a 1 decimal', () => {
    expect(wpm(strokes(1), 7_000)).toBe(1.7)
  })

  it('solo cuenta las pulsaciones correctas', () => {
    expect(wpm([...strokes(9), stroke(false)], 12_000)).toBe(9)
  })

  it('devuelve 0 cuando el tiempo es cero o negativo', () => {
    expect(wpm(strokes(10), 0)).toBe(0)
    expect(wpm(strokes(10), -500)).toBe(0)
  })
})

describe('accuracy', () => {
  it('es 1 sin pulsaciones', () => {
    expect(accuracy([])).toBe(1)
  })

  it('es 1 con todas correctas y 0 con todas incorrectas', () => {
    expect(accuracy(strokes(5))).toBe(1)
    expect(accuracy(strokes(5, false))).toBe(0)
  })

  it('divide correctas entre totales contando errores corregidos', () => {
    expect(accuracy([...strokes(9), stroke(false)])).toBe(0.9)
    expect(accuracy([stroke(false), stroke(false), stroke(true)])).toBeCloseTo(1 / 3)
  })
})

describe('summarize', () => {
  it('resume ppm, precisión, caracteres correctos y errores', () => {
    expect(summarize([...strokes(9), stroke(false)], 12_000)).toEqual({
      wpm: 9,
      accuracy: 0.9,
      chars: 9,
      errors: 1,
    })
  })

  it('resume sin pulsaciones con precisión 1 y ppm 0', () => {
    expect(summarize([], 12_000)).toEqual({ wpm: 0, accuracy: 1, chars: 0, errors: 0 })
    expect(summarize([], 0)).toEqual({ wpm: 0, accuracy: 1, chars: 0, errors: 0 })
  })
})
