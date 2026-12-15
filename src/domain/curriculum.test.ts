import { STAGES, unlockedChars } from './curriculum'
import { LAYOUTS, findKeyForChar } from './layouts'

const EXPECTED_STAGES: { id: number; newChars: string[]; minWpm: number }[] = [
  { id: 1, newChars: ['f', 'j'], minWpm: 8 },
  { id: 2, newChars: ['d', 'k'], minWpm: 8 },
  { id: 3, newChars: ['s', 'l'], minWpm: 8 },
  { id: 4, newChars: ['a', 'ñ'], minWpm: 8 },
  { id: 5, newChars: ['g', 'h'], minWpm: 8 },
  { id: 6, newChars: ['r', 'u'], minWpm: 10 },
  { id: 7, newChars: ['e', 'i'], minWpm: 10 },
  { id: 8, newChars: ['t', 'y'], minWpm: 10 },
  { id: 9, newChars: ['w', 'o'], minWpm: 10 },
  { id: 10, newChars: ['q', 'p'], minWpm: 10 },
  { id: 11, newChars: ['v', 'm'], minWpm: 12 },
  { id: 12, newChars: ['c', ','], minWpm: 12 },
  { id: 13, newChars: ['b', 'n'], minWpm: 12 },
  { id: 14, newChars: ['x', '.'], minWpm: 12 },
  { id: 15, newChars: ['z', '-'], minWpm: 12 },
  { id: 16, newChars: [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'Ñ'], minWpm: 12 },
  { id: 17, newChars: ['á', 'é', 'í', 'ó', 'ú', 'ü'], minWpm: 12 },
  { id: 18, newChars: ['¿', '?', '¡', '!', ';', ':'], minWpm: 12 },
  { id: 19, newChars: [...'1234567890'], minWpm: 12 },
]

describe('STAGES', () => {
  it('define las 19 etapas con la tabla fijada', () => {
    expect(STAGES).toHaveLength(19)
    expect(STAGES.map(({ id, newChars, minWpm }) => ({ id, newChars, minWpm }))).toEqual(EXPECTED_STAGES)
  })

  it('da a cada etapa un nombre legible y único', () => {
    const names = STAGES.map((stage) => stage.name)

    expect(new Set(names).size).toBe(STAGES.length)
    for (const name of names) {
      expect(name.trim().length).toBeGreaterThan(0)
    }
  })
})

describe('unlockedChars', () => {
  it('en la etapa 1 solo desbloquea f, j y el espacio', () => {
    expect(unlockedChars(1)).toEqual(new Set(['f', 'j', ' ']))
  })

  it('acumula las etapas anteriores e incluye el espacio desde la etapa 1', () => {
    const stage4 = unlockedChars(4)

    expect(stage4).toEqual(new Set([' ', 'f', 'j', 'd', 'k', 's', 'l', 'a', 'ñ']))
    expect(stage4.has('ñ')).toBe(true)
    expect(stage4.has('g')).toBe(false)
    expect(stage4.has('h')).toBe(false)

    for (let id = 1; id <= STAGES.length; id += 1) {
      expect(unlockedChars(id).has(' ')).toBe(true)
    }
  })

  it('cada etapa añade solo sus newChars sin quitar los anteriores', () => {
    let previous = new Set<string>()

    for (const stage of STAGES) {
      const current = unlockedChars(stage.id)

      for (const ch of previous) {
        expect(current.has(ch)).toBe(true)
      }
      for (const ch of stage.newChars) {
        expect(current.has(ch)).toBe(true)
      }

      const added = [...current].filter((ch) => !previous.has(ch))
      const expectedAdded = stage.id === 1 ? [...stage.newChars, ' '] : stage.newChars
      expect(new Set(added)).toEqual(new Set(expectedAdded))
      previous = current
    }
  })

  it('desbloquea mayúsculas, tildes, signos y números en su etapa', () => {
    expect(unlockedChars(15).has('A')).toBe(false)
    expect(unlockedChars(16).has('A')).toBe(true)
    expect(unlockedChars(16).has('Z')).toBe(true)
    expect(unlockedChars(16).has('Ñ')).toBe(true)
    expect(unlockedChars(16).has('á')).toBe(false)

    expect(unlockedChars(17).has('á')).toBe(true)
    expect(unlockedChars(17).has('ü')).toBe(true)
    expect(unlockedChars(17).has('1')).toBe(false)

    expect(unlockedChars(18).has('¿')).toBe(true)
    expect(unlockedChars(18).has(':')).toBe(true)
    expect(unlockedChars(18).has('0')).toBe(false)

    expect(unlockedChars(19).has('0')).toBe(true)
    expect(unlockedChars(19).has('9')).toBe(true)
  })

  it('todos los caracteres de las etapas existen en ambas distribuciones', () => {
    for (const name of ['latam', 'es'] as const) {
      for (const stage of STAGES) {
        for (const ch of stage.newChars) {
          expect(findKeyForChar(LAYOUTS[name], ch), `${name} etapa ${stage.id}: ${ch}`).toBeDefined()
        }
      }
      expect(findKeyForChar(LAYOUTS[name], ' ')).toBeDefined()
    }
  })
})
