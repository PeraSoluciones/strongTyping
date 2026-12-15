export type Stage = {
  id: number
  name: string
  newChars: string[]
  minWpm: number
}

export const STAGES: Stage[] = [
  { id: 1, name: 'Fila central: f, j', newChars: ['f', 'j'], minWpm: 8 },
  { id: 2, name: 'Fila central: d, k', newChars: ['d', 'k'], minWpm: 8 },
  { id: 3, name: 'Fila central: s, l', newChars: ['s', 'l'], minWpm: 8 },
  { id: 4, name: 'Fila central: a, ñ', newChars: ['a', 'ñ'], minWpm: 8 },
  { id: 5, name: 'Fila central: g, h', newChars: ['g', 'h'], minWpm: 8 },
  { id: 6, name: 'Fila superior: r, u', newChars: ['r', 'u'], minWpm: 10 },
  { id: 7, name: 'Fila superior: e, i', newChars: ['e', 'i'], minWpm: 10 },
  { id: 8, name: 'Fila superior: t, y', newChars: ['t', 'y'], minWpm: 10 },
  { id: 9, name: 'Fila superior: w, o', newChars: ['w', 'o'], minWpm: 10 },
  { id: 10, name: 'Fila superior: q, p', newChars: ['q', 'p'], minWpm: 10 },
  { id: 11, name: 'Fila inferior: v, m', newChars: ['v', 'm'], minWpm: 12 },
  { id: 12, name: 'Fila inferior: c, coma', newChars: ['c', ','], minWpm: 12 },
  { id: 13, name: 'Fila inferior: b, n', newChars: ['b', 'n'], minWpm: 12 },
  { id: 14, name: 'Fila inferior: x, punto', newChars: ['x', '.'], minWpm: 12 },
  { id: 15, name: 'Fila inferior: z, guion', newChars: ['z', '-'], minWpm: 12 },
  { id: 16, name: 'Mayúsculas', newChars: [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'Ñ'], minWpm: 12 },
  { id: 17, name: 'Tildes y diéresis', newChars: ['á', 'é', 'í', 'ó', 'ú', 'ü'], minWpm: 12 },
  { id: 18, name: 'Signos de puntuación', newChars: ['¿', '?', '¡', '!', ';', ':'], minWpm: 12 },
  { id: 19, name: 'Números', newChars: [...'1234567890'], minWpm: 12 },
]

export function unlockedChars(stageId: number): Set<string> {
  const chars = new Set<string>()
  if (stageId >= 1) {
    chars.add(' ')
  }

  for (const stage of STAGES) {
    if (stage.id > stageId) {
      break
    }
    for (const ch of stage.newChars) {
      chars.add(ch)
    }
  }

  return chars
}
