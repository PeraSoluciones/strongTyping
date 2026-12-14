import { CORPUS, type Theme } from '../content/corpus'
import { STAGES, unlockedChars } from './curriculum'
import {
  adaptiveText,
  adjustDifficulty,
  lessonText,
  miniTestText,
  mulberry32,
  realText,
  type Difficulty,
} from './generator'
import type { StatsMap } from './stats'

const THEMES: Theme[] = ['refranes', 'recetas', 'viajes', 'salud', 'noticias', 'hogar']

describe('mulberry32', () => {
  it('produce la misma secuencia con la misma semilla', () => {
    const a = mulberry32(42)
    const b = mulberry32(42)

    expect(Array.from({ length: 5 }, () => a())).toEqual(Array.from({ length: 5 }, () => b()))
  })

  it('devuelve valores en [0, 1)', () => {
    const rng = mulberry32(7)
    for (let i = 0; i < 50; i += 1) {
      const value = rng()
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })
})

describe('adjustDifficulty', () => {
  it.each<[Difficulty, number, Difficulty]>([
    [3, 0.85, 2],
    [3, 0.97, 4],
    [5, 0.99, 5],
    [1, 0.5, 1],
    [3, 0.92, 3],
  ])('ajusta %d con precisión %d a %d', (start, accuracy, expected) => {
    expect(adjustDifficulty(start, accuracy)).toBe(expected)
  })

  it('mantiene la dificultad dentro del rango 0.90–0.95 inclusive', () => {
    expect(adjustDifficulty(3, 0.9)).toBe(3)
    expect(adjustDifficulty(3, 0.95)).toBe(3)
    expect(adjustDifficulty(2, 0.89)).toBe(1)
    expect(adjustDifficulty(4, 0.96)).toBe(5)
  })
})

describe('generadores', () => {
  const generators = [
    { name: 'lessonText', length: 120, run: (stageId: number) => lessonText(stageId, mulberry32(7)) },
    {
      name: 'adaptiveText',
      length: 120,
      run: (stageId: number) => adaptiveText(stageId, {}, 3, mulberry32(7)),
    },
    { name: 'realText', length: 160, run: (stageId: number) => realText(stageId, null, mulberry32(7)) },
    { name: 'miniTestText', length: 200, run: (stageId: number) => miniTestText(stageId, mulberry32(7)) },
  ]

  it('en todas las etapas solo usan caracteres desbloqueados y respetan el formato', () => {
    for (const stage of STAGES) {
      const allowed = unlockedChars(stage.id)

      for (const generator of generators) {
        const text = generator.run(stage.id)
        const label = `${generator.name} etapa ${stage.id}`

        expect(text.length, label).toBeGreaterThanOrEqual(generator.length * 0.8)
        expect(text, label).toBe(text.trim())
        expect(text, label).not.toBe('')
        expect(text, label).not.toMatch(/\s{2,}/)

        for (const ch of text) {
          expect(allowed.has(ch), `${label}: ${JSON.stringify(ch)}`).toBe(true)
        }
      }
    }
  })

  it('respetan un largo personalizado', () => {
    expect(lessonText(8, mulberry32(2), 80).length).toBeGreaterThanOrEqual(64)
    expect(adaptiveText(8, {}, 2, mulberry32(2), 80).length).toBeGreaterThanOrEqual(64)
    expect(realText(8, null, mulberry32(2), 80).length).toBeGreaterThanOrEqual(64)
    expect(miniTestText(8, mulberry32(2), 80).length).toBeGreaterThanOrEqual(64)
  })

  it('son deterministas con la misma semilla', () => {
    expect(lessonText(7, mulberry32(3))).toBe(lessonText(7, mulberry32(3)))
    expect(adaptiveText(7, {}, 3, mulberry32(3))).toBe(adaptiveText(7, {}, 3, mulberry32(3)))
    expect(realText(18, 'hogar', mulberry32(3))).toBe(realText(18, 'hogar', mulberry32(3)))
    expect(miniTestText(9, mulberry32(3))).toBe(miniTestText(9, mulberry32(3)))
  })
})

describe('lessonText', () => {
  it('dedica al menos 40 % de las palabras a los caracteres nuevos de cada etapa', () => {
    for (const stage of STAGES) {
      const text = lessonText(stage.id, mulberry32(stage.id * 17))
      const words = text.split(' ')
      const newChars = new Set(stage.newChars)
      const emphasized = words.filter((word) => [...word].some((ch) => newChars.has(ch)))

      expect(emphasized.length / words.length, `etapa ${stage.id}`).toBeGreaterThanOrEqual(0.4)
    }
  })
})

describe('adaptiveText', () => {
  it('en etapa 1 con stats vacías devuelve texto no vacío solo con f, j y espacio (Review Focus 5)', () => {
    const text = adaptiveText(1, {}, 1, mulberry32(123))

    expect(text.length).toBeGreaterThan(0)
    expect(text.length).toBeGreaterThanOrEqual(120 * 0.8)
    expect(text).toMatch(/^[fj ]+$/)
    expect(text).not.toMatch(/^\s|\s$|\s{2,}/)
  })

  it('enfatiza ñ en etapa 6 cuando tiene tasa de error alta', () => {
    const stats: StatsMap = {
      ñ: { id: 'ñ', emaLatency: 0, emaError: 0.5, samples: 10 },
    }
    const countÑ = (text: string) => [...text].filter((ch) => ch === 'ñ').length

    for (const seed of [1, 2, 3, 4, 5]) {
      const withStats = adaptiveText(6, stats, 3, mulberry32(seed))
      const withoutStats = adaptiveText(6, {}, 3, mulberry32(seed))

      expect(countÑ(withStats), `semilla ${seed}`).toBeGreaterThan(countÑ(withoutStats))
    }
  })

  it('respeta el largo máximo de palabra según la dificultad', () => {
    for (const difficulty of [1, 3, 5] as Difficulty[]) {
      const text = adaptiveText(19, {}, difficulty, mulberry32(5))

      for (const word of text.split(' ')) {
        expect(word.length, `dificultad ${difficulty}: ${word}`).toBeLessThanOrEqual(3 + difficulty * 2)
      }
    }
  })
})

describe('realText', () => {
  it('en etapa 1 recurre a adaptiveText y solo usa f, j y espacio', () => {
    const text = realText(1, null, mulberry32(3))

    expect(text).toMatch(/^[fj ]+$/)
    expect(text.length).toBeGreaterThanOrEqual(160 * 0.8)
  })

  it('en una etapa con todos los caracteres usa palabras del tema pedido', () => {
    for (const theme of THEMES) {
      const text = realText(18, theme, mulberry32(11))
      const themeWords = new Set(
        CORPUS.filter((entry) => entry.theme === theme).flatMap((entry) => entry.text.split(' ')),
      )

      for (const word of text.split(' ')) {
        expect(themeWords.has(word), `${theme}: ${word}`).toBe(true)
      }
    }
  })
})

describe('miniTestText', () => {
  it('limita las palabras al largo de la dificultad fija 3 (máximo 9 letras)', () => {
    const text = miniTestText(19, mulberry32(4))

    for (const word of text.split(' ')) {
      expect(word.length, word).toBeLessThanOrEqual(9)
    }
  })

  it('en etapa 1 devuelve texto no vacío solo con f, j y espacio', () => {
    const text = miniTestText(1, mulberry32(8))

    expect(text).toMatch(/^[fj ]+$/)
    expect(text.length).toBeGreaterThanOrEqual(200 * 0.8)
  })
})
