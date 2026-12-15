import type { Route } from '../data/db'
import { chooseRoute, startingStage, type TouchAnswer } from './routing'

describe('chooseRoute', () => {
  const CASES: [wpm: number, accuracy: number, answer: TouchAnswer, expected: Route][] = [
    [10, 0.9, 'si', 'aprender'],
    [35, 0.95, 'no', 'acelerada'],
    [18, 0.9, 'no', 'aprender'],
    [35, 0.95, 'si', 'tacto'],
    [25, 0.95, 'si', 'acelerada'],
  ]

  it.each(CASES)(
    'con %s PPM, precisión %s y respuesta "%s" elige la ruta %s',
    (wpm, accuracy, answer, expected) => {
      expect(chooseRoute({ wpm, accuracy }, answer)).toBe(expected)
    },
  )

  it('manda a Aprender por debajo de 15 PPM sea cual sea la respuesta', () => {
    expect(chooseRoute({ wpm: 14.9, accuracy: 1 }, 'si')).toBe('aprender')
    expect(chooseRoute({ wpm: 14.9, accuracy: 1 }, 'aveces')).toBe('aprender')
    expect(chooseRoute({ wpm: 14.9, accuracy: 1 }, 'no')).toBe('aprender')
  })

  it('con "no" exige 20 PPM para la ruta acelerada', () => {
    expect(chooseRoute({ wpm: 15, accuracy: 0.95 }, 'no')).toBe('aprender')
    expect(chooseRoute({ wpm: 19.9, accuracy: 0.95 }, 'no')).toBe('aprender')
    expect(chooseRoute({ wpm: 20, accuracy: 0.95 }, 'no')).toBe('acelerada')
  })

  it('con "aveces" elige acelerada desde 15 PPM', () => {
    expect(chooseRoute({ wpm: 15, accuracy: 0.8 }, 'aveces')).toBe('acelerada')
    expect(chooseRoute({ wpm: 45, accuracy: 0.99 }, 'aveces')).toBe('acelerada')
  })

  it('con "si" exige 30 PPM y precisión 0.9 para la ruta al tacto', () => {
    expect(chooseRoute({ wpm: 30, accuracy: 0.9 }, 'si')).toBe('tacto')
    expect(chooseRoute({ wpm: 30, accuracy: 0.89 }, 'si')).toBe('acelerada')
    expect(chooseRoute({ wpm: 29.9, accuracy: 0.99 }, 'si')).toBe('acelerada')
    expect(chooseRoute({ wpm: 45, accuracy: 0.85 }, 'si')).toBe('acelerada')
  })
})

describe('startingStage', () => {
  it('empieza en la etapa 1 para aprender y acelerada', () => {
    expect(startingStage('aprender')).toBe(1)
    expect(startingStage('acelerada')).toBe(1)
  })

  it('empieza en la etapa 19 para tacto', () => {
    expect(startingStage('tacto')).toBe(19)
  })
})
