import type { Keystroke } from './capture'
import { updateStats, weakness, type KeyStat } from './stats'

type StrokeOptions = {
  correct?: boolean
  latencyMs?: number
}

function stroke(expected: string, options: StrokeOptions = {}): Keystroke {
  const correct = options.correct ?? true
  return {
    expected,
    typed: correct ? expected : '#',
    correct,
    latencyMs: options.latencyMs ?? 0,
    t: 0,
  }
}

function stat(overrides: Partial<KeyStat> = {}): KeyStat {
  return { id: 'a', emaLatency: 0, emaError: 0, samples: 5, ...overrides }
}

describe('updateStats', () => {
  it('crea entradas para cada tecla esperada y para el bigrama', () => {
    const map = updateStats({}, [stroke('m', { latencyMs: 200 }), stroke('a', { latencyMs: 300 })])

    expect(Object.keys(map).sort()).toEqual(['a', 'm', 'ma'])
    expect(map.m).toEqual({ id: 'm', emaLatency: 200, emaError: 0, samples: 1 })
    expect(map.a).toEqual({ id: 'a', emaLatency: 300, emaError: 0, samples: 1 })
    expect(map.ma).toEqual({ id: 'ma', emaLatency: 300, emaError: 0, samples: 1 })
  })

  it('comparte estadística entre mayúsculas y minúsculas', () => {
    const map = updateStats({}, [stroke('A', { latencyMs: 200 }), stroke('a', { latencyMs: 400 })])

    expect(Object.keys(map).sort()).toEqual(['a', 'aa'])
    expect(map.a.id).toBe('a')
    expect(map.a.samples).toBe(2)
    expect(map.a.emaLatency).toBeCloseTo(220)
    expect(map.aa).toEqual({ id: 'aa', emaLatency: 400, emaError: 0, samples: 1 })
  })

  it('usa bigramas en minúsculas', () => {
    const map = updateStats({}, [stroke('M', { latencyMs: 100 }), stroke('A', { latencyMs: 200 })])

    expect(Object.keys(map).sort()).toEqual(['a', 'm', 'ma'])
    expect(map.ma).toEqual({ id: 'ma', emaLatency: 200, emaError: 0, samples: 1 })
  })

  it('inicializa con el primer sample y aplica EMA con α = 0.1', () => {
    const map = updateStats({}, [
      stroke('a', { latencyMs: 100 }),
      stroke('a', { latencyMs: 200 }),
      stroke('a', { latencyMs: 300 }),
    ])

    expect(map.a.emaLatency).toBeCloseTo(129)
    expect(map.a.emaError).toBe(0)
    expect(map.a.samples).toBe(3)
  })

  it('cuenta cada pulsación incorrecta como error y no como latencia', () => {
    const map = updateStats({}, [
      stroke('a', { correct: false, latencyMs: 50 }),
      stroke('a', { correct: false, latencyMs: 60 }),
      stroke('a', { latencyMs: 250 }),
    ])

    expect(map.a.samples).toBe(3)
    expect(map.a.emaError).toBeCloseTo(0.9)
    expect(map.a.emaLatency).toBe(250)
  })

  it('lleva emaError hacia 0 con una pulsación correcta', () => {
    const map = updateStats({}, [
      stroke('a', { correct: false }),
      stroke('a', { latencyMs: 200 }),
    ])

    expect(map.a.emaError).toBeCloseTo(0.9)
    expect(map.a.emaLatency).toBe(200)
  })

  it('mantiene emaError en 1 mientras solo hay errores', () => {
    const map = updateStats({}, [
      stroke('a', { correct: false }),
      stroke('a', { correct: false }),
    ])

    expect(map.a.emaError).toBe(1)
    expect(map.a.samples).toBe(2)
  })

  it('forma el bigrama con la posición correcta anterior, no con la tecla incorrecta', () => {
    const map = updateStats({}, [
      stroke('m', { correct: false }),
      stroke('m', { latencyMs: 150 }),
      stroke('a', { correct: false }),
      stroke('a', { latencyMs: 250 }),
    ])

    expect(Object.keys(map).sort()).toEqual(['a', 'm', 'ma'])
    expect(map.m.samples).toBe(2)
    expect(map.m.emaError).toBeCloseTo(0.9)
    expect(map.a.samples).toBe(2)
    expect(map.a.emaError).toBeCloseTo(0.9)
    expect(map.ma.samples).toBe(2)
    expect(map.ma.emaError).toBeCloseTo(0.9)
    expect(map.ma.emaLatency).toBe(250)
  })

  it('solo crea bigramas cuando ambos caracteres esperados son letras', () => {
    const map = updateStats({}, [
      stroke('a', { latencyMs: 100 }),
      stroke(' ', { latencyMs: 100 }),
      stroke('1', { latencyMs: 100 }),
      stroke('b', { latencyMs: 100 }),
    ])

    expect(map.a).toBeDefined()
    expect(map[' ']).toEqual({ id: ' ', emaLatency: 100, emaError: 0, samples: 1 })
    expect(map['1']).toEqual({ id: '1', emaLatency: 100, emaError: 0, samples: 1 })
    expect(map.b).toBeDefined()
    expect(map['a ']).toBeUndefined()
    expect(map[' 1']).toBeUndefined()
    expect(map['1b']).toBeUndefined()
    expect(map['ab']).toBeUndefined()
  })

  it('reconoce letras acentuadas y la ñ en bigramas', () => {
    const map = updateStats({}, [stroke('ñ', { latencyMs: 100 }), stroke('á', { latencyMs: 100 })])

    expect(map['ñá']).toEqual({ id: 'ñá', emaLatency: 100, emaError: 0, samples: 1 })
  })

  it('ignora las latencias de 0 ms para no sesgar emaLatency', () => {
    const base = updateStats({}, [stroke('a', { latencyMs: 200 })])
    const map = updateStats(base, [
      stroke('a', { latencyMs: 0 }),
      stroke('a', { latencyMs: 300 }),
    ])

    expect(map.a.samples).toBe(3)
    expect(map.a.emaLatency).toBeCloseTo(210)
    expect(map.a.emaError).toBe(0)
  })

  it('cuenta el sample y el error aunque la latencia sea 0 ms', () => {
    const map = updateStats({}, [
      stroke('a', { correct: false, latencyMs: 0 }),
      stroke('a', { latencyMs: 0 }),
    ])

    expect(map.a.samples).toBe(2)
    expect(map.a.emaError).toBeCloseTo(0.9)
    expect(map.a.emaLatency).toBe(0)
  })

  it('ignora latencias mayores a 3000 ms pero las cuenta como sample de error', () => {
    const base = updateStats({}, [stroke('a', { latencyMs: 200 })])
    const map = updateStats(base, [stroke('a', { latencyMs: 5000 })])

    expect(map.a.emaLatency).toBe(200)
    expect(map.a.emaError).toBe(0)
    expect(map.a.samples).toBe(2)

    const created = updateStats({}, [stroke('a', { latencyMs: 4000 })])
    expect(created.a).toEqual({ id: 'a', emaLatency: 0, emaError: 0, samples: 1 })
  })

  it('incluye la latencia de exactamente 3000 ms', () => {
    const map = updateStats({}, [stroke('a', { latencyMs: 3000 })])

    expect(map.a.emaLatency).toBe(3000)
  })

  it('acumula estadísticas entre llamadas sin mutar el mapa anterior', () => {
    const first = updateStats({}, [stroke('m', { latencyMs: 100 })])
    const snapshot = structuredClone(first)

    const second = updateStats(first, [stroke('m', { latencyMs: 300 })])

    expect(first).toEqual(snapshot)
    expect(second).not.toBe(first)
    expect(second.m.samples).toBe(2)
    expect(second.m.emaLatency).toBeCloseTo(120)
  })
})

describe('weakness', () => {
  it('devuelve 1.5 con menos de 5 samples', () => {
    for (const samples of [0, 1, 4]) {
      expect(weakness(stat({ samples, emaLatency: 900, emaError: 1 }), 250)).toBe(1.5)
    }
  })

  it('calcula la debilidad a partir de 5 samples', () => {
    expect(weakness(stat({ samples: 5, emaLatency: 0, emaError: 0 }), 250)).toBeLessThan(1.5)
  })

  it('crece con más tasa de error', () => {
    const low = weakness(stat({ samples: 10, emaLatency: 200, emaError: 0.05 }), 250)
    const high = weakness(stat({ samples: 10, emaLatency: 200, emaError: 0.4 }), 250)

    expect(high).toBeGreaterThan(low)
  })

  it('crece con más latencia', () => {
    const fast = weakness(stat({ samples: 10, emaLatency: 150, emaError: 0.1 }), 250)
    const slow = weakness(stat({ samples: 10, emaLatency: 600, emaError: 0.1 }), 250)

    expect(slow).toBeGreaterThan(fast)
  })

  it('compara la latencia con la latencia objetivo', () => {
    const againstShort = weakness(stat({ samples: 10, emaLatency: 500, emaError: 0 }), 250)
    const againstLong = weakness(stat({ samples: 10, emaLatency: 500, emaError: 0 }), 500)

    expect(againstShort).toBeGreaterThan(againstLong)
  })
})
