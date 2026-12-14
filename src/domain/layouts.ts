export type Finger = 'lp' | 'lr' | 'lm' | 'li' | 'ri' | 'rm' | 'rr' | 'rp' | 'thumb'

export type KeyDef = {
  code: string
  base: string
  shift?: string
  finger: Finger
  row: 0 | 1 | 2 | 3 | 4
}

export type KeyMatch = {
  key: KeyDef
  shift: boolean
  dead?: string
}

export const LAYOUTS: Record<'latam' | 'es', KeyDef[]> = {
  latam: [
    // Fila 0: números
    { code: 'Backquote', base: '|', shift: '°', finger: 'lp', row: 0 },
    { code: 'Digit1', base: '1', shift: '!', finger: 'lp', row: 0 },
    { code: 'Digit2', base: '2', shift: '"', finger: 'lr', row: 0 },
    { code: 'Digit3', base: '3', shift: '#', finger: 'lm', row: 0 },
    { code: 'Digit4', base: '4', shift: '$', finger: 'li', row: 0 },
    { code: 'Digit5', base: '5', shift: '%', finger: 'li', row: 0 },
    { code: 'Digit6', base: '6', shift: '&', finger: 'ri', row: 0 },
    { code: 'Digit7', base: '7', shift: '/', finger: 'ri', row: 0 },
    { code: 'Digit8', base: '8', shift: '(', finger: 'rm', row: 0 },
    { code: 'Digit9', base: '9', shift: ')', finger: 'rr', row: 0 },
    { code: 'Digit0', base: '0', shift: '=', finger: 'rp', row: 0 },
    { code: 'Minus', base: "'", shift: '?', finger: 'rp', row: 0 },
    { code: 'Equal', base: '¿', shift: '¡', finger: 'rp', row: 0 },

    // Fila 1: superior
    { code: 'KeyQ', base: 'q', shift: 'Q', finger: 'lp', row: 1 },
    { code: 'KeyW', base: 'w', shift: 'W', finger: 'lr', row: 1 },
    { code: 'KeyE', base: 'e', shift: 'E', finger: 'lm', row: 1 },
    { code: 'KeyR', base: 'r', shift: 'R', finger: 'li', row: 1 },
    { code: 'KeyT', base: 't', shift: 'T', finger: 'li', row: 1 },
    { code: 'KeyY', base: 'y', shift: 'Y', finger: 'ri', row: 1 },
    { code: 'KeyU', base: 'u', shift: 'U', finger: 'ri', row: 1 },
    { code: 'KeyI', base: 'i', shift: 'I', finger: 'rm', row: 1 },
    { code: 'KeyO', base: 'o', shift: 'O', finger: 'rr', row: 1 },
    { code: 'KeyP', base: 'p', shift: 'P', finger: 'rp', row: 1 },
    { code: 'BracketLeft', base: '´', shift: '¨', finger: 'rp', row: 1 },
    { code: 'BracketRight', base: '+', shift: '*', finger: 'rp', row: 1 },

    // Fila 2: central
    { code: 'KeyA', base: 'a', shift: 'A', finger: 'lp', row: 2 },
    { code: 'KeyS', base: 's', shift: 'S', finger: 'lr', row: 2 },
    { code: 'KeyD', base: 'd', shift: 'D', finger: 'lm', row: 2 },
    { code: 'KeyF', base: 'f', shift: 'F', finger: 'li', row: 2 },
    { code: 'KeyG', base: 'g', shift: 'G', finger: 'li', row: 2 },
    { code: 'KeyH', base: 'h', shift: 'H', finger: 'ri', row: 2 },
    { code: 'KeyJ', base: 'j', shift: 'J', finger: 'ri', row: 2 },
    { code: 'KeyK', base: 'k', shift: 'K', finger: 'rm', row: 2 },
    { code: 'KeyL', base: 'l', shift: 'L', finger: 'rr', row: 2 },
    { code: 'Semicolon', base: 'ñ', shift: 'Ñ', finger: 'rp', row: 2 },
    { code: 'Quote', base: '{', shift: '[', finger: 'rp', row: 2 },
    { code: 'Backslash', base: '}', shift: ']', finger: 'rp', row: 2 },

    // Fila 3: inferior
    { code: 'IntlBackslash', base: '<', shift: '>', finger: 'lp', row: 3 },
    { code: 'KeyZ', base: 'z', shift: 'Z', finger: 'lp', row: 3 },
    { code: 'KeyX', base: 'x', shift: 'X', finger: 'lr', row: 3 },
    { code: 'KeyC', base: 'c', shift: 'C', finger: 'lm', row: 3 },
    { code: 'KeyV', base: 'v', shift: 'V', finger: 'li', row: 3 },
    { code: 'KeyB', base: 'b', shift: 'B', finger: 'li', row: 3 },
    { code: 'KeyN', base: 'n', shift: 'N', finger: 'ri', row: 3 },
    { code: 'KeyM', base: 'm', shift: 'M', finger: 'ri', row: 3 },
    { code: 'Comma', base: ',', shift: ';', finger: 'rm', row: 3 },
    { code: 'Period', base: '.', shift: ':', finger: 'rr', row: 3 },
    { code: 'Slash', base: '-', shift: '_', finger: 'rp', row: 3 },

    // Fila 4: espacio
    { code: 'Space', base: ' ', finger: 'thumb', row: 4 },
  ],

  es: [
    // Fila 0: números
    { code: 'Backquote', base: 'º', shift: 'ª', finger: 'lp', row: 0 },
    { code: 'Digit1', base: '1', shift: '!', finger: 'lp', row: 0 },
    { code: 'Digit2', base: '2', shift: '"', finger: 'lr', row: 0 },
    { code: 'Digit3', base: '3', shift: '·', finger: 'lm', row: 0 },
    { code: 'Digit4', base: '4', shift: '$', finger: 'li', row: 0 },
    { code: 'Digit5', base: '5', shift: '%', finger: 'li', row: 0 },
    { code: 'Digit6', base: '6', shift: '&', finger: 'ri', row: 0 },
    { code: 'Digit7', base: '7', shift: '/', finger: 'ri', row: 0 },
    { code: 'Digit8', base: '8', shift: '(', finger: 'rm', row: 0 },
    { code: 'Digit9', base: '9', shift: ')', finger: 'rr', row: 0 },
    { code: 'Digit0', base: '0', shift: '=', finger: 'rp', row: 0 },
    { code: 'Minus', base: "'", shift: '?', finger: 'rp', row: 0 },
    { code: 'Equal', base: '¡', shift: '¿', finger: 'rp', row: 0 },

    // Fila 1: superior
    { code: 'KeyQ', base: 'q', shift: 'Q', finger: 'lp', row: 1 },
    { code: 'KeyW', base: 'w', shift: 'W', finger: 'lr', row: 1 },
    { code: 'KeyE', base: 'e', shift: 'E', finger: 'lm', row: 1 },
    { code: 'KeyR', base: 'r', shift: 'R', finger: 'li', row: 1 },
    { code: 'KeyT', base: 't', shift: 'T', finger: 'li', row: 1 },
    { code: 'KeyY', base: 'y', shift: 'Y', finger: 'ri', row: 1 },
    { code: 'KeyU', base: 'u', shift: 'U', finger: 'ri', row: 1 },
    { code: 'KeyI', base: 'i', shift: 'I', finger: 'rm', row: 1 },
    { code: 'KeyO', base: 'o', shift: 'O', finger: 'rr', row: 1 },
    { code: 'KeyP', base: 'p', shift: 'P', finger: 'rp', row: 1 },
    { code: 'BracketLeft', base: '`', shift: '^', finger: 'rp', row: 1 },
    { code: 'BracketRight', base: '+', shift: '*', finger: 'rp', row: 1 },

    // Fila 2: central
    { code: 'KeyA', base: 'a', shift: 'A', finger: 'lp', row: 2 },
    { code: 'KeyS', base: 's', shift: 'S', finger: 'lr', row: 2 },
    { code: 'KeyD', base: 'd', shift: 'D', finger: 'lm', row: 2 },
    { code: 'KeyF', base: 'f', shift: 'F', finger: 'li', row: 2 },
    { code: 'KeyG', base: 'g', shift: 'G', finger: 'li', row: 2 },
    { code: 'KeyH', base: 'h', shift: 'H', finger: 'ri', row: 2 },
    { code: 'KeyJ', base: 'j', shift: 'J', finger: 'ri', row: 2 },
    { code: 'KeyK', base: 'k', shift: 'K', finger: 'rm', row: 2 },
    { code: 'KeyL', base: 'l', shift: 'L', finger: 'rr', row: 2 },
    { code: 'Semicolon', base: 'ñ', shift: 'Ñ', finger: 'rp', row: 2 },
    { code: 'Quote', base: '´', shift: '¨', finger: 'rp', row: 2 },
    { code: 'Backslash', base: 'ç', shift: 'Ç', finger: 'rp', row: 2 },

    // Fila 3: inferior
    { code: 'IntlBackslash', base: '<', shift: '>', finger: 'lp', row: 3 },
    { code: 'KeyZ', base: 'z', shift: 'Z', finger: 'lp', row: 3 },
    { code: 'KeyX', base: 'x', shift: 'X', finger: 'lr', row: 3 },
    { code: 'KeyC', base: 'c', shift: 'C', finger: 'lm', row: 3 },
    { code: 'KeyV', base: 'v', shift: 'V', finger: 'li', row: 3 },
    { code: 'KeyB', base: 'b', shift: 'B', finger: 'li', row: 3 },
    { code: 'KeyN', base: 'n', shift: 'N', finger: 'ri', row: 3 },
    { code: 'KeyM', base: 'm', shift: 'M', finger: 'ri', row: 3 },
    { code: 'Comma', base: ',', shift: ';', finger: 'rm', row: 3 },
    { code: 'Period', base: '.', shift: ':', finger: 'rr', row: 3 },
    { code: 'Slash', base: '-', shift: '_', finger: 'rp', row: 3 },

    // Fila 4: espacio
    { code: 'Space', base: ' ', finger: 'thumb', row: 4 },
  ],
}

// En ambas distribuciones la tecla de tilde aguda y diéresis es la misma:
// ´ sin Shift y ¨ con Shift (para ü se pulsa Shift + tecla muerta y luego u).
const ACCENTED_BASE: Record<string, string> = {
  á: 'a',
  é: 'e',
  í: 'i',
  ó: 'o',
  ú: 'u',
  ü: 'u',
}

export function findKeyForChar(layout: KeyDef[], ch: string): KeyMatch | undefined {
  const accentedBase = ACCENTED_BASE[ch]
  if (accentedBase !== undefined) {
    const vowelKey = layout.find((key) => key.base === accentedBase)
    const deadKey = layout.find((key) => key.base === '´' && key.shift === '¨')
    if (vowelKey === undefined || deadKey === undefined) {
      return undefined
    }
    return { key: vowelKey, shift: false, dead: deadKey.code }
  }

  const baseKey = layout.find((key) => key.base === ch)
  if (baseKey !== undefined) {
    return { key: baseKey, shift: false }
  }

  const shiftedKey = layout.find((key) => key.shift === ch)
  if (shiftedKey !== undefined) {
    return { key: shiftedKey, shift: true }
  }

  return undefined
}
