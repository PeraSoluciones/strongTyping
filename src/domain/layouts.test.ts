import { LAYOUTS, findKeyForChar, type Finger, type KeyDef } from './layouts'

const LAYOUT_NAMES = ['latam', 'es'] as const

const ROW_CODES = [
  [
    'Backquote',
    'Digit1',
    'Digit2',
    'Digit3',
    'Digit4',
    'Digit5',
    'Digit6',
    'Digit7',
    'Digit8',
    'Digit9',
    'Digit0',
    'Minus',
    'Equal',
  ],
  ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight'],
  ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote', 'Backslash'],
  ['IntlBackslash', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash'],
  ['Space'],
] as const

const EXPECTED_FINGERS: Record<string, Finger> = {
  Backquote: 'lp',
  Digit1: 'lp',
  Digit2: 'lr',
  Digit3: 'lm',
  Digit4: 'li',
  Digit5: 'li',
  Digit6: 'ri',
  Digit7: 'ri',
  Digit8: 'rm',
  Digit9: 'rr',
  Digit0: 'rp',
  Minus: 'rp',
  Equal: 'rp',
  KeyQ: 'lp',
  KeyW: 'lr',
  KeyE: 'lm',
  KeyR: 'li',
  KeyT: 'li',
  KeyY: 'ri',
  KeyU: 'ri',
  KeyI: 'rm',
  KeyO: 'rr',
  KeyP: 'rp',
  BracketLeft: 'rp',
  BracketRight: 'rp',
  KeyA: 'lp',
  KeyS: 'lr',
  KeyD: 'lm',
  KeyF: 'li',
  KeyG: 'li',
  KeyH: 'ri',
  KeyJ: 'ri',
  KeyK: 'rm',
  KeyL: 'rr',
  Semicolon: 'rp',
  Quote: 'rp',
  Backslash: 'rp',
  IntlBackslash: 'lp',
  KeyZ: 'lp',
  KeyX: 'lr',
  KeyC: 'lm',
  KeyV: 'li',
  KeyB: 'li',
  KeyN: 'ri',
  KeyM: 'ri',
  Comma: 'rm',
  Period: 'rr',
  Slash: 'rp',
  Space: 'thumb',
}

function keyByCode(keys: KeyDef[], code: string): KeyDef {
  const key = keys.find((candidate) => candidate.code === code)
  if (key === undefined) {
    throw new Error(`No existe la tecla ${code}`)
  }
  return key
}

function expectSymbols(keys: KeyDef[], expected: Record<string, [string, string]>): void {
  for (const [code, [base, shift]] of Object.entries(expected)) {
    expect(keyByCode(keys, code)).toMatchObject({ base, shift })
  }
}

const SHARED_NUMBER_SHIFTS: Record<string, [string, string]> = {
  Digit1: ['1', '!'],
  Digit2: ['2', '"'],
  Digit4: ['4', '$'],
  Digit5: ['5', '%'],
  Digit6: ['6', '&'],
  Digit7: ['7', '/'],
  Digit8: ['8', '('],
  Digit9: ['9', ')'],
  Digit0: ['0', '='],
}

describe('LAYOUTS', () => {
  it('coloca la ñ en Semicolon, fila central y dedo rp en ambas distribuciones', () => {
    for (const name of LAYOUT_NAMES) {
      const keys = LAYOUTS[name]
      expect(keyByCode(keys, 'Semicolon')).toMatchObject({
        base: 'ñ',
        shift: 'Ñ',
        finger: 'rp',
        row: 2,
      })
      expect(keys.find((key) => key.base === 'ñ')).toMatchObject({
        code: 'Semicolon',
        row: 2,
        finger: 'rp',
      })
    }
  })

  it('modela solo el bloque alfanumérico ISO 60% con cinco filas', () => {
    const expectedCodes = ROW_CODES.flat()
    const expectedRowByCode = new Map<string, number>(
      ROW_CODES.flatMap((row, rowIndex) => row.map((code) => [code, rowIndex] as const)),
    )

    for (const name of LAYOUT_NAMES) {
      const keys = LAYOUTS[name]

      expect(keys.map((key) => key.code)).toEqual(expectedCodes)
      expect(keys.every((key) => key.row === expectedRowByCode.get(key.code))).toBe(true)
    }
  })

  it('usa códigos de tecla únicos y símbolos imprimibles sin ambigüedad', () => {
    for (const name of LAYOUT_NAMES) {
      const keys = LAYOUTS[name]
      const codes = keys.map((key) => key.code)
      const printedChars = keys.flatMap((key) => (key.shift === undefined ? [key.base] : [key.base, key.shift]))

      expect(new Set(codes).size).toBe(codes.length)
      expect(new Set(printedChars).size).toBe(printedChars.length)
    }
  })

  it('asigna los dedos por columnas estándar en ambas distribuciones', () => {
    for (const name of LAYOUT_NAMES) {
      const fingers = Object.fromEntries(LAYOUTS[name].map((key) => [key.code, key.finger]))
      expect(fingers).toEqual(EXPECTED_FINGERS)
    }
  })

  it('define las letras QWERTY con su mayúscula en Shift', () => {
    for (const name of LAYOUT_NAMES) {
      const letters = LAYOUTS[name].filter((key) => /^Key[A-Z]$/.test(key.code))
      expect(letters).toHaveLength(26)

      for (const key of letters) {
        const base = key.code.slice(3).toLowerCase()
        expect(key).toMatchObject({
          base,
          shift: base.toUpperCase(),
          row: expect.any(Number),
          finger: expect.any(String),
        })
      }
    }
  })

  it('usa los símbolos de Latinoamérica indicados', () => {
    const latam = LAYOUTS.latam

    expectSymbols(latam, {
      ...SHARED_NUMBER_SHIFTS,
      Digit3: ['3', '#'],
      Backquote: ['|', '°'],
      Minus: ["'", '?'],
      Equal: ['¿', '¡'],
      BracketLeft: ['´', '¨'],
      BracketRight: ['+', '*'],
      Semicolon: ['ñ', 'Ñ'],
      Quote: ['{', '['],
      Backslash: ['}', ']'],
      IntlBackslash: ['<', '>'],
      Comma: [',', ';'],
      Period: ['.', ':'],
      Slash: ['-', '_'],
    })
  })

  it('usa los símbolos de España indicados', () => {
    const es = LAYOUTS.es

    expectSymbols(es, {
      ...SHARED_NUMBER_SHIFTS,
      Digit3: ['3', '·'],
      Backquote: ['º', 'ª'],
      Minus: ["'", '?'],
      Equal: ['¡', '¿'],
      BracketLeft: ['`', '^'],
      BracketRight: ['+', '*'],
      Semicolon: ['ñ', 'Ñ'],
      Quote: ['´', '¨'],
      Backslash: ['ç', 'Ç'],
      IntlBackslash: ['<', '>'],
      Comma: [',', ';'],
      Period: ['.', ':'],
      Slash: ['-', '_'],
    })
  })

  it('define el espacio en la fila 4 con el dedo pulgar', () => {
    for (const name of LAYOUT_NAMES) {
      expect(keyByCode(LAYOUTS[name], 'Space')).toEqual({
        code: 'Space',
        base: ' ',
        finger: 'thumb',
        row: 4,
      })
    }
  })
})

describe('findKeyForChar', () => {
  it('resuelve letras con y sin Shift', () => {
    expect(findKeyForChar(LAYOUTS.latam, 'f')).toMatchObject({ key: { code: 'KeyF' }, shift: false })
    expect(findKeyForChar(LAYOUTS.latam, 'F')).toMatchObject({ key: { code: 'KeyF' }, shift: true })
    expect(findKeyForChar(LAYOUTS.es, 'A')).toMatchObject({ key: { code: 'KeyA' }, shift: true })
    expect(findKeyForChar(LAYOUTS.es, 'Ñ')).toMatchObject({ key: { code: 'Semicolon' }, shift: true })
    expect(findKeyForChar(LAYOUTS.latam, 'ñ')).toMatchObject({ key: { code: 'Semicolon' }, shift: false })
    expect(findKeyForChar(LAYOUTS.es, 'ç')).toMatchObject({ key: { code: 'Backslash' }, shift: false })
    expect(findKeyForChar(LAYOUTS.es, 'Ç')).toMatchObject({ key: { code: 'Backslash' }, shift: true })
  })

  it('devuelve la tecla de la vocal y la tecla muerta para las vocales con tilde', () => {
    const cases = [
      ['á', 'KeyA'],
      ['é', 'KeyE'],
      ['í', 'KeyI'],
      ['ó', 'KeyO'],
      ['ú', 'KeyU'],
    ] as const

    for (const [ch, code] of cases) {
      expect(findKeyForChar(LAYOUTS.latam, ch)).toMatchObject({
        key: { code },
        shift: false,
        dead: 'BracketLeft',
      })
      expect(findKeyForChar(LAYOUTS.es, ch)).toMatchObject({
        key: { code },
        shift: false,
        dead: 'Quote',
      })
    }
  })

  it('devuelve la tecla muerta de diéresis para ü', () => {
    for (const [name, dead] of [
      ['latam', 'BracketLeft'],
      ['es', 'Quote'],
    ] as const) {
      expect(findKeyForChar(LAYOUTS[name], 'ü')).toMatchObject({
        key: { code: 'KeyU' },
        shift: false,
        dead,
      })
      expect(keyByCode(LAYOUTS[name], dead)).toMatchObject({ base: '´', shift: '¨' })
    }
  })

  it('resuelve símbolos, signos y números según la distribución', () => {
    expect(findKeyForChar(LAYOUTS.latam, '¿')).toMatchObject({ key: { code: 'Equal' }, shift: false })
    expect(findKeyForChar(LAYOUTS.latam, '¡')).toMatchObject({ key: { code: 'Equal' }, shift: true })
    expect(findKeyForChar(LAYOUTS.es, '¡')).toMatchObject({ key: { code: 'Equal' }, shift: false })
    expect(findKeyForChar(LAYOUTS.es, '¿')).toMatchObject({ key: { code: 'Equal' }, shift: true })
    expect(findKeyForChar(LAYOUTS.latam, '{')).toMatchObject({ key: { code: 'Quote' }, shift: false })
    expect(findKeyForChar(LAYOUTS.latam, '[')).toMatchObject({ key: { code: 'Quote' }, shift: true })
    expect(findKeyForChar(LAYOUTS.latam, '}')).toMatchObject({ key: { code: 'Backslash' }, shift: false })
    expect(findKeyForChar(LAYOUTS.latam, ']')).toMatchObject({ key: { code: 'Backslash' }, shift: true })
    expect(findKeyForChar(LAYOUTS.latam, ';')).toMatchObject({ key: { code: 'Comma' }, shift: true })
    expect(findKeyForChar(LAYOUTS.latam, ':')).toMatchObject({ key: { code: 'Period' }, shift: true })
    expect(findKeyForChar(LAYOUTS.latam, '?')).toMatchObject({ key: { code: 'Minus' }, shift: true })
    expect(findKeyForChar(LAYOUTS.es, '?')).toMatchObject({ key: { code: 'Minus' }, shift: true })
    expect(findKeyForChar(LAYOUTS.latam, '#')).toMatchObject({ key: { code: 'Digit3' }, shift: true })
    expect(findKeyForChar(LAYOUTS.es, '·')).toMatchObject({ key: { code: 'Digit3' }, shift: true })
    expect(findKeyForChar(LAYOUTS.latam, '|')).toMatchObject({ key: { code: 'Backquote' }, shift: false })
    expect(findKeyForChar(LAYOUTS.latam, '°')).toMatchObject({ key: { code: 'Backquote' }, shift: true })
    expect(findKeyForChar(LAYOUTS.es, 'º')).toMatchObject({ key: { code: 'Backquote' }, shift: false })
    expect(findKeyForChar(LAYOUTS.es, 'ª')).toMatchObject({ key: { code: 'Backquote' }, shift: true })
    expect(findKeyForChar(LAYOUTS.latam, '=')).toMatchObject({ key: { code: 'Digit0' }, shift: true })
    expect(findKeyForChar(LAYOUTS.latam, '-')).toMatchObject({ key: { code: 'Slash' }, shift: false })
    expect(findKeyForChar(LAYOUTS.latam, '_')).toMatchObject({ key: { code: 'Slash' }, shift: true })
    expect(findKeyForChar(LAYOUTS.latam, ' ')).toMatchObject({ key: { code: 'Space' }, shift: false })
  })

  it('reconoce los caracteres impresos de cada tecla', () => {
    for (const name of LAYOUT_NAMES) {
      for (const key of LAYOUTS[name]) {
        expect(findKeyForChar(LAYOUTS[name], key.base)).toMatchObject({
          key: { code: key.code },
          shift: false,
        })
        if (key.shift !== undefined) {
          expect(findKeyForChar(LAYOUTS[name], key.shift)).toMatchObject({
            key: { code: key.code },
            shift: true,
          })
        }
      }
    }
  })

  it('devuelve undefined para caracteres no definidos', () => {
    expect(findKeyForChar(LAYOUTS.latam, '@')).toBeUndefined()
    expect(findKeyForChar(LAYOUTS.es, '€')).toBeUndefined()
    expect(findKeyForChar(LAYOUTS.latam, 'Á')).toBeUndefined()
    expect(findKeyForChar(LAYOUTS.es, 'Á')).toBeUndefined()
  })
})
