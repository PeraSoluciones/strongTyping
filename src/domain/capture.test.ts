import { applyKey, createCapture, type CaptureState, type KeyInput } from './capture'

function press(key: string, t: number, code = ''): KeyInput {
  return { key, code, t }
}

function applyAll(state: CaptureState, keys: KeyInput[]): CaptureState {
  return keys.reduce(applyKey, state)
}

const IGNORED_KEYS = [
  'Shift',
  'Control',
  'Alt',
  'AltGraph',
  'Meta',
  'CapsLock',
  'Backspace',
  'Tab',
  'Enter',
  'Escape',
  'ArrowLeft',
  'F1',
]

describe('createCapture', () => {
  it('inicia el estado al comienzo del texto', () => {
    expect(createCapture('fj')).toEqual({
      text: 'fj',
      index: 0,
      strokes: [],
      startedAt: null,
      lastT: null,
      deadAt: null,
      errorAtIndex: false,
      layoutWarning: false,
      done: false,
    })
  })

  it('marca done cuando el texto está vacío', () => {
    const state = createCapture('')

    expect(state.done).toBe(true)
    expect(state.index).toBe(0)
    expect(applyKey(state, press('f', 100, 'KeyF'))).toEqual(state)
  })
})

describe('applyKey', () => {
  it('registra las pulsaciones correctas con su latencia hasta completar el texto', () => {
    const state = applyAll(createCapture('fj'), [press('f', 100, 'KeyF'), press('j', 300, 'KeyJ')])

    expect(state.done).toBe(true)
    expect(state.index).toBe(2)
    expect(state.startedAt).toBe(100)
    expect(state.lastT).toBe(300)
    expect(state.deadAt).toBeNull()
    expect(state.errorAtIndex).toBe(false)
    expect(state.strokes).toEqual([
      { expected: 'f', typed: 'f', correct: true, latencyMs: 0, t: 100 },
      { expected: 'j', typed: 'j', correct: true, latencyMs: 200, t: 300 },
    ])
  })

  it('ignora Shift y registra la mayúscula como una única pulsación correcta', () => {
    const state = applyAll(createCapture('F'), [press('Shift', 50, 'ShiftLeft'), press('F', 100, 'KeyF')])

    expect(state.strokes).toEqual([{ expected: 'F', typed: 'F', correct: true, latencyMs: 0, t: 100 }])
    expect(state.startedAt).toBe(100)
    expect(state.lastT).toBe(100)
    expect(state.done).toBe(true)
  })

  it('distingue mayúsculas de minúsculas al validar', () => {
    const state = applyAll(createCapture('F'), [press('f', 100, 'KeyF'), press('F', 200, 'KeyF')])

    expect(state.strokes).toEqual([
      { expected: 'F', typed: 'f', correct: false, latencyMs: 0, t: 100 },
      { expected: 'F', typed: 'F', correct: true, latencyMs: 100, t: 200 },
    ])
    expect(state.done).toBe(true)
  })

  it('valida por key y no por code', () => {
    const correct = applyKey(createCapture('f'), press('f', 100, 'KeyD'))
    expect(correct.strokes[0]).toMatchObject({ expected: 'f', typed: 'f', correct: true })

    const wrong = applyKey(createCapture('f'), press('d', 100, 'KeyF'))
    expect(wrong.strokes[0]).toMatchObject({ expected: 'f', typed: 'd', correct: false })
  })

  it('ignora modificadores y teclas no imprimibles sin registrar pulsaciones', () => {
    const initial = createCapture('f')

    for (const key of IGNORED_KEYS) {
      expect(applyKey(initial, press(key, 50))).toEqual(initial)
    }
  })

  it('ignora Backspace, Tab y Enter después de un error sin tocar errorAtIndex', () => {
    const afterError = applyKey(createCapture('f'), press('d', 100, 'KeyD'))

    let state = afterError
    for (const ignored of ['Backspace', 'Tab', 'Enter']) {
      state = applyKey(state, press(ignored, 150))
    }

    expect(state).toEqual(afterError)
    expect(state.errorAtIndex).toBe(true)
    expect(state.strokes).toHaveLength(1)
  })

  it('marca deadAt con la primera tecla muerta y no la registra como pulsación ni error', () => {
    const initial = createCapture('á')
    const dead = applyKey(initial, press('Dead', 100, 'BracketLeft'))

    expect(dead).toEqual({ ...initial, deadAt: 100 })
    expect(dead.strokes).toEqual([])
    expect(dead.errorAtIndex).toBe(false)

    const secondDead = applyKey(dead, press('Dead', 150, 'BracketLeft'))
    expect(secondDead.deadAt).toBe(100)
    expect(secondDead.strokes).toEqual([])
  })

  it('suma el tiempo de la tecla muerta a la latencia del carácter acentuado', () => {
    const state = applyAll(createCapture('aá'), [
      press('a', 0, 'KeyA'),
      press('Dead', 100, 'BracketLeft'),
      press('á', 180, 'KeyA'),
    ])

    expect(state.strokes).toEqual([
      { expected: 'a', typed: 'a', correct: true, latencyMs: 0, t: 0 },
      { expected: 'á', typed: 'á', correct: true, latencyMs: 180, t: 180 },
    ])
    expect(state.deadAt).toBeNull()
    expect(state.startedAt).toBe(0)
    expect(state.lastT).toBe(180)
    expect(state.done).toBe(true)
  })

  it('usa la tecla muerta como marca de composición sin alterar lastT', () => {
    const state = applyAll(createCapture('á'), [press('Dead', 100, 'BracketLeft'), press('á', 180, 'KeyA')])

    expect(state.strokes).toEqual([{ expected: 'á', typed: 'á', correct: true, latencyMs: 0, t: 180 }])
    expect(state.startedAt).toBe(180)
    expect(state.lastT).toBe(180)
    expect(state.done).toBe(true)
  })

  it('limpia deadAt tras un imprimible incorrecto y no fija startedAt con la tecla muerta', () => {
    const state = applyAll(createCapture('á'), [press('Dead', 100, 'BracketLeft'), press('a', 200, 'KeyA')])

    expect(state.strokes).toEqual([{ expected: 'á', typed: 'a', correct: false, latencyMs: 0, t: 200 }])
    expect(state.deadAt).toBeNull()
    expect(state.startedAt).toBe(200)
    expect(state.lastT).toBe(200)
    expect(state.errorAtIndex).toBe(true)
  })

  it('conserva errorAtIndex si llega una tecla muerta después de un error', () => {
    const afterError = applyKey(createCapture('f'), press('d', 100, 'KeyD'))
    const afterDead = applyKey(afterError, press('Dead', 150, 'BracketLeft'))

    expect(afterDead.errorAtIndex).toBe(true)
    expect(afterDead.deadAt).toBe(150)
    expect(afterDead.strokes).toEqual(afterError.strokes)

    const afterCorrect = applyKey(afterDead, press('f', 250, 'KeyF'))
    expect(afterCorrect.errorAtIndex).toBe(false)
    expect(afterCorrect.deadAt).toBeNull()
    expect(afterCorrect.strokes).toEqual([
      { expected: 'f', typed: 'd', correct: false, latencyMs: 0, t: 100 },
      { expected: 'f', typed: 'f', correct: true, latencyMs: 150, t: 250 },
    ])
    expect(afterCorrect.done).toBe(true)
  })

  it('cuenta cada tecla incorrecta como error sin avanzar el cursor', () => {
    const start = createCapture('f')
    const afterD = applyKey(start, press('d', 100, 'KeyD'))
    const afterS = applyKey(afterD, press('s', 200, 'KeyS'))

    expect(afterD.index).toBe(0)
    expect(afterD.errorAtIndex).toBe(true)
    expect(afterD.done).toBe(false)
    expect(afterS.index).toBe(0)
    expect(afterS.errorAtIndex).toBe(true)
    expect(afterS.done).toBe(false)

    const afterF = applyKey(afterS, press('f', 300, 'KeyF'))

    expect(afterF.index).toBe(1)
    expect(afterF.done).toBe(true)
    expect(afterF.errorAtIndex).toBe(false)
    expect(afterF.startedAt).toBe(100)
    expect(afterF.strokes).toEqual([
      { expected: 'f', typed: 'd', correct: false, latencyMs: 0, t: 100 },
      { expected: 'f', typed: 's', correct: false, latencyMs: 100, t: 200 },
      { expected: 'f', typed: 'f', correct: true, latencyMs: 100, t: 300 },
    ])
  })

  it('trata el espacio como carácter imprimible', () => {
    const state = applyAll(createCapture('f j'), [
      press('f', 0, 'KeyF'),
      press(' ', 100, 'Space'),
      press('j', 250, 'KeyJ'),
    ])

    expect(state.done).toBe(true)
    expect(state.strokes).toEqual([
      { expected: 'f', typed: 'f', correct: true, latencyMs: 0, t: 0 },
      { expected: ' ', typed: ' ', correct: true, latencyMs: 100, t: 100 },
      { expected: 'j', typed: 'j', correct: true, latencyMs: 150, t: 250 },
    ])

    const wrongSpace = applyKey(createCapture('f'), press(' ', 50, 'Space'))
    expect(wrongSpace.strokes).toEqual([{ expected: 'f', typed: ' ', correct: false, latencyMs: 0, t: 50 }])
    expect(wrongSpace.errorAtIndex).toBe(true)
    expect(wrongSpace.index).toBe(0)
  })

  it('no acepta más pulsaciones después de completar el texto', () => {
    const done = applyKey(createCapture('f'), press('f', 100, 'KeyF'))
    expect(done.done).toBe(true)

    expect(applyKey(done, press('j', 200, 'KeyJ'))).toEqual(done)
    expect(applyKey(done, press('Dead', 250, 'BracketLeft'))).toEqual(done)
    expect(applyKey(done, press(';', 300, 'Semicolon'))).toEqual(done)
  })

  it('activa layoutWarning cuando se espera ñ y llega ; o `', () => {
    for (const typed of [';', '`']) {
      const state = applyKey(createCapture('ñ'), press(typed, 100))

      expect(state.layoutWarning).toBe(true)
      expect(state.strokes[0]).toMatchObject({ expected: 'ñ', typed, correct: false })
      expect(state.index).toBe(0)
    }

    expect(applyKey(createCapture('n'), press(';', 100)).layoutWarning).toBe(false)
    expect(applyKey(createCapture('ñ'), press('n', 100)).layoutWarning).toBe(false)
  })

  it(`activa layoutWarning cuando se espera vocal con tilde y llega [ ' o {`, () => {
    for (const expected of ['á', 'é', 'í', 'ó', 'ú', 'ü']) {
      for (const typed of ['[', "'", '{']) {
        expect(applyKey(createCapture(expected), press(typed, 100)).layoutWarning).toBe(true)
      }
    }

    for (const typed of ['[', "'", '{']) {
      expect(applyKey(createCapture('a'), press(typed, 100)).layoutWarning).toBe(false)
    }
  })

  it('mantiene layoutWarning activo durante el resto de la captura', () => {
    const state = applyAll(createCapture('ñf'), [
      press(';', 0, 'Semicolon'),
      press('ñ', 100, 'Semicolon'),
      press('f', 200, 'KeyF'),
    ])

    expect(state.layoutWarning).toBe(true)
    expect(state.done).toBe(true)
    expect(state.strokes.map((stroke) => stroke.correct)).toEqual([false, true, true])
  })

  it('no activa layoutWarning por teclas incorrectas que no indican otra distribución', () => {
    const state = applyAll(createCapture('f'), [press('d', 100), press('s', 200), press('f', 300)])

    expect(state.layoutWarning).toBe(false)
  })

  it('no muta los estados anteriores al aplicar nuevas teclas', () => {
    const initial = createCapture('fj')
    const afterF = applyKey(initial, press('f', 100, 'KeyF'))
    const afterJ = applyKey(afterF, press('j', 300, 'KeyJ'))

    expect(initial).toEqual({
      text: 'fj',
      index: 0,
      strokes: [],
      startedAt: null,
      lastT: null,
      deadAt: null,
      errorAtIndex: false,
      layoutWarning: false,
      done: false,
    })
    expect(afterF.strokes).toHaveLength(1)
    expect(afterF.index).toBe(1)
    expect(afterF.done).toBe(false)
    expect(afterJ.strokes).toHaveLength(2)
  })
})
