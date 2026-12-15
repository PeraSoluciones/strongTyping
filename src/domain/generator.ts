import { CORPUS, type Theme } from '../content/corpus'
import wordsEs from '../content/words.es.json'
import { STAGES, unlockedChars, type Stage } from './curriculum'
import { weakness, type StatsMap } from './stats'

export type Difficulty = 1 | 2 | 3 | 4 | 5

type WordEntry = { w: string; f: number }

type WeightedToken = { text: string; weight: number }

type LessonContext = {
  stage: Stage
  letters: string[]
  eligible: WordEntry[]
}

const WORDS = wordsEs as WordEntry[]

const DIFFICULTY_MIN = 1
const DIFFICULTY_MAX = 5
const ACCURACY_LOW = 0.9
const ACCURACY_HIGH = 0.95

const MIN_REAL_WORDS = 30
const MIN_CORPUS_WORDS = 10
const PSEUDO_POOL_SIZE = 30
const PSEUDO_MIN_LENGTH = 2
const PSEUDO_MAX_LENGTH = 5
const MAX_FREQUENT_WORDS = 500

const NEUTRAL_KEY_WEAKNESS = 1
const MIN_KEY_WEIGHT = 0.05
const FOCUS_BOOST = 30

const REAL_TEXT_DIFFICULTY: Difficulty = 3
const MINI_TEST_DIFFICULTY: Difficulty = 3

const LETTER_PATTERN = /\p{L}/u
const ALNUM_PATTERN = /[\p{L}\p{N}]/u
const DIGIT_PATTERN = /\d/

function isLetter(char: string): boolean {
  return LETTER_PATTERN.test(char)
}

function isDigit(char: string): boolean {
  return DIGIT_PATTERN.test(char)
}

function isUpper(char: string): boolean {
  return char === char.toUpperCase() && char !== char.toLowerCase()
}

function maxWordLength(difficulty: Difficulty): number {
  return 3 + difficulty * 2
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0

  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function adjustDifficulty(d: Difficulty, accuracy: number): Difficulty {
  const next = accuracy < ACCURACY_LOW ? d - 1 : accuracy > ACCURACY_HIGH ? d + 1 : d
  return Math.min(DIFFICULTY_MAX, Math.max(DIFFICULTY_MIN, next)) as Difficulty
}

function stageOf(stageId: number): Stage {
  return STAGES.find((stage) => stage.id === stageId) ?? STAGES[0]
}

function targetLatencyMs(stage: Stage): number {
  return 60_000 / (stage.minWpm * 5)
}

function unlockedLetters(unlocked: Set<string>): string[] {
  return [...unlocked].filter((char) => isLetter(char) && char === char.toLowerCase()).sort()
}

function eligibleWords(stageId: number, maxLength: number): WordEntry[] {
  const unlocked = unlockedChars(stageId)

  return WORDS.filter(
    (entry) => entry.w.length <= maxLength && [...entry.w].every((char) => unlocked.has(char)),
  )
}

function pickRandom<T>(items: T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)]
}

function makePseudoWord(alphabet: string[], rng: () => number, required?: string): string {
  const length = PSEUDO_MIN_LENGTH + Math.floor(rng() * (PSEUDO_MAX_LENGTH - PSEUDO_MIN_LENGTH + 1))
  const chars: string[] = []

  for (let i = 0; i < length; i += 1) {
    chars.push(alphabet[Math.floor(rng() * alphabet.length)])
  }

  if (required !== undefined) {
    chars[Math.floor(rng() * length)] = required
  }

  return chars.join('')
}

function pickWeighted(tokens: WeightedToken[], rng: () => number): string {
  let total = 0
  for (const token of tokens) {
    total += token.weight
  }

  let target = rng() * total
  for (const token of tokens) {
    target -= token.weight
    if (target < 0) {
      return token.text
    }
  }

  return tokens[tokens.length - 1].text
}

function fillText(tokens: WeightedToken[], rng: () => number, length: number): string {
  const words: string[] = []
  let totalLength = 0

  while (totalLength < length) {
    const word = pickWeighted(tokens, rng)
    words.push(word)
    totalLength += word.length + (words.length > 1 ? 1 : 0)
  }

  return words.join(' ')
}

function keyWeight(char: string, stats: StatsMap, targetLatencyMs: number): number {
  const stat = stats[char]
  if (!stat) {
    return NEUTRAL_KEY_WEAKNESS
  }

  return Math.max(weakness(stat, targetLatencyMs), MIN_KEY_WEIGHT)
}

function focusKeys(
  letters: string[],
  stats: StatsMap,
  targetLatencyMs: number,
  difficulty: Difficulty,
): Set<string> {
  const count = 1 + Math.floor(difficulty / 2)

  return new Set(
    letters
      .map((char) => ({ char, score: keyWeight(char, stats, targetLatencyMs) }))
      .filter((entry) => entry.score > NEUTRAL_KEY_WEAKNESS)
      .sort((a, b) => b.score - a.score || (a.char < b.char ? -1 : a.char > b.char ? 1 : 0))
      .slice(0, count)
      .map((entry) => entry.char),
  )
}

function wordWeight(
  word: string,
  stats: StatsMap,
  targetLatencyMs: number,
  focused: Set<string>,
): number {
  const chars = [...word]
  let sum = 0
  let hasFocus = false

  for (const char of chars) {
    const lower = char.toLowerCase()
    sum += keyWeight(lower, stats, targetLatencyMs)
    if (focused.has(lower)) {
      hasFocus = true
    }
  }

  return (sum / chars.length) * (hasFocus ? FOCUS_BOOST : 1)
}

export function adaptiveText(
  stageId: number,
  stats: StatsMap,
  d: Difficulty,
  rng: () => number,
  length = 120,
): string {
  const stage = stageOf(stageId)
  const target = targetLatencyMs(stage)
  const unlocked = unlockedChars(stageId)
  const letters = unlockedLetters(unlocked)
  const focused = focusKeys(letters, stats, target, d)
  const realWords = eligibleWords(stageId, maxWordLength(d))

  const pool: WeightedToken[] = realWords.map((entry) => ({
    text: entry.w,
    weight: wordWeight(entry.w, stats, target, focused),
  }))

  if (realWords.length < MIN_REAL_WORDS) {
    const focusedList = [...focused]
    for (let i = 0; i < PSEUDO_POOL_SIZE; i += 1) {
      const required =
        focusedList.length > 0 && i % 2 === 0 ? focusedList[i % focusedList.length] : undefined
      const pseudo = makePseudoWord(letters, rng, required)
      pool.push({ text: pseudo, weight: wordWeight(pseudo, stats, target, focused) })
    }
  }

  return fillText(pool, rng, length)
}

function anyEligibleWord(context: LessonContext, rng: () => number): string {
  if (context.eligible.length > 0) {
    return pickRandom(context.eligible, rng).w
  }

  return makePseudoWord(context.letters, rng)
}

function baseWord(context: LessonContext, rng: () => number, preferred: string[]): string {
  const preferredLower = preferred.map((char) => char.toLowerCase())
  if (preferredLower.length === 0 || context.eligible.length === 0) {
    return anyEligibleWord(context, rng)
  }

  const matching = context.eligible.filter((entry) =>
    preferredLower.some((char) => entry.w.includes(char)),
  )

  return matching.length > 0 ? pickRandom(matching, rng).w : anyEligibleWord(context, rng)
}

function numericToken(digits: string[], rng: () => number): string {
  const length = 2 + Math.floor(rng() * 3)
  const chars: string[] = []

  for (let i = 0; i < length; i += 1) {
    chars.push(pickRandom(digits, rng))
  }

  return chars.join('')
}

function letterEmphasisToken(context: LessonContext, rng: () => number, newLetters: string[]): string {
  const chosen = pickRandom(newLetters, rng)
  const candidates = context.eligible.filter((entry) => entry.w.includes(chosen))

  if (candidates.length > 0) {
    return pickRandom(candidates, rng).w
  }

  return makePseudoWord(context.letters, rng, chosen)
}

function symbolEmphasisToken(
  context: LessonContext,
  rng: () => number,
  symbols: string[],
  letterChars: string[],
): string {
  const base = baseWord(context, rng, letterChars)

  if (symbols.includes(',')) {
    return `${base},`
  }
  if (symbols.includes('.')) {
    return `${base}.`
  }
  if (symbols.includes('-')) {
    const second = baseWord(context, rng, [])
    return `${base}-${second}`
  }

  return pickRandom([`¿${base}?`, `¡${base}!`, `${base};`, `${base}:`], rng)
}

function emphasisToken(context: LessonContext, rng: () => number): string {
  const newChars = context.stage.newChars
  const digits = newChars.filter(isDigit)
  if (digits.length > 0) {
    return numericToken(digits, rng)
  }

  const letterChars = newChars.filter(isLetter)
  const symbols = newChars.filter((char) => !isLetter(char) && !isDigit(char))
  if (letterChars.some(isUpper)) {
    return baseWord(context, rng, []).replace(/^./, (char) => char.toUpperCase())
  }
  if (symbols.length > 0) {
    return symbolEmphasisToken(context, rng, symbols, letterChars)
  }
  if (letterChars.length > 0) {
    return letterEmphasisToken(context, rng, letterChars)
  }

  return anyEligibleWord(context, rng)
}

export function lessonText(stageId: number, rng: () => number, length = 120): string {
  const stage = stageOf(stageId)
  const unlocked = unlockedChars(stageId)
  const context: LessonContext = {
    stage,
    letters: unlockedLetters(unlocked),
    eligible: eligibleWords(stageId, 12),
  }
  const upperStage = stage.newChars.some(isUpper)
  const canEndChunk = unlocked.has('.')

  const tokens: string[] = []
  let totalLength = 0

  while (totalLength < length) {
    const emphasized = tokens.length % 2 === 0
    let token = emphasized ? emphasisToken(context, rng) : anyEligibleWord(context, rng)

    if (upperStage && !emphasized && canEndChunk) {
      token = `${token}.`
    }

    tokens.push(token)
    totalLength += token.length + (tokens.length > 1 ? 1 : 0)
  }

  return tokens.join(' ')
}

export function realText(
  stageId: number,
  theme: Theme | null,
  rng: () => number,
  length = 160,
): string {
  const unlocked = unlockedChars(stageId)
  const entries = theme === null ? CORPUS : CORPUS.filter((entry) => entry.theme === theme)
  const phrases: string[] = []
  const distinctWords = new Set<string>()

  for (const entry of entries) {
    const words = entry.text.split(' ').filter((word) => [...word].every((char) => unlocked.has(char)))
    if (words.length === 0) {
      continue
    }

    phrases.push(words.join(' '))
    for (const word of words) {
      if (ALNUM_PATTERN.test(word)) {
        distinctWords.add(word)
      }
    }
  }

  if (distinctWords.size < MIN_CORPUS_WORDS) {
    return adaptiveText(stageId, {}, REAL_TEXT_DIFFICULTY, rng, length)
  }

  const chunks: string[] = []
  let totalLength = 0
  let previous = ''

  while (totalLength < length) {
    let index = Math.floor(rng() * phrases.length)
    if (phrases.length > 1 && phrases[index] === previous) {
      index = (index + 1) % phrases.length
    }

    const phrase = phrases[index]
    previous = phrase
    chunks.push(phrase)
    totalLength += phrase.length + (chunks.length > 1 ? 1 : 0)
  }

  return chunks.join(' ')
}

export function miniTestText(stageId: number, rng: () => number, length = 200): string {
  const unlocked = unlockedChars(stageId)
  const eligible = eligibleWords(stageId, maxWordLength(MINI_TEST_DIFFICULTY))

  if (eligible.length > 0) {
    const frequent = [...eligible]
      .sort((a, b) => b.f - a.f)
      .slice(0, MAX_FREQUENT_WORDS)
    return fillText(
      frequent.map((entry) => ({ text: entry.w, weight: 1 })),
      rng,
      length,
    )
  }

  const letters = unlockedLetters(unlocked)
  const pseudo = Array.from({ length: PSEUDO_POOL_SIZE }, () => ({
    text: makePseudoWord(letters, rng),
    weight: 1,
  }))

  return fillText(pseudo, rng, length)
}
