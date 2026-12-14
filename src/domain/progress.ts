import type { Profile, Result, SessionLog } from '../data/db'

export type Achievement = {
  id: string
  title: string
  at?: string
}

const DAY_MS = 24 * 60 * 60 * 1000
const MIN_COMPARISON_DAYS = 14
const STREAK_TARGET = 7

const ACHIEVEMENT_TITLES = {
  wpm20: '20 PPM por primera vez',
  wpm30: '30 PPM por primera vez',
  wpm40: '40 PPM por primera vez',
  streak7: '7 días seguidos',
  'row-home': 'Fila central dominada',
  'row-top': 'Fila superior dominada',
  'row-bottom': 'Fila inferior dominada',
  'all-letters': 'Todas las letras',
} as const

const WPM_ACHIEVEMENTS: { id: keyof typeof ACHIEVEMENT_TITLES; threshold: number }[] = [
  { id: 'wpm20', threshold: 20 },
  { id: 'wpm30', threshold: 30 },
  { id: 'wpm40', threshold: 40 },
]

const STAGE_ACHIEVEMENTS: { id: keyof typeof ACHIEVEMENT_TITLES; stageId: number }[] = [
  { id: 'row-home', stageId: 6 },
  { id: 'row-top', stageId: 11 },
  { id: 'row-bottom', stageId: 16 },
  { id: 'all-letters', stageId: 17 },
]

function localDateKey(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dayNumber(dayKey: string): number {
  const [year, month, day] = dayKey.split('-').map(Number)
  return Date.UTC(year, month - 1, day) / DAY_MS
}

function sortedByAt<T extends { at: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
}

export function localDay(iso: string): string {
  return localDateKey(new Date(iso))
}

export function dailyPoints(results: Result[]): Result[] {
  const minis = sortedByAt(results.filter((result) => result.kind === 'mini'))
  const seenDays = new Set<string>()
  const points: Result[] = []

  for (const mini of minis) {
    const day = localDay(mini.at)
    if (seenDays.has(day)) {
      continue
    }
    seenDays.add(day)
    points.push(mini)
  }

  return points
}

export function referencePoints(results: Result[]): Result[] {
  return sortedByAt(results.filter((result) => result.kind === 'reference'))
}

export function streak(sessions: SessionLog[], today: Date): number {
  const completedDays = new Set(
    sessions
      .filter((session) => session.completed)
      .map((session) => dayNumber(localDay(session.at))),
  )
  const todayNumber = dayNumber(localDateKey(today))
  let cursor = completedDays.has(todayNumber) ? todayNumber : todayNumber - 1
  let count = 0

  while (completedDays.has(cursor)) {
    count += 1
    cursor -= 1
  }

  return count
}

export function referenceDue(results: Result[], today: Date): boolean {
  const todayNumber = dayNumber(localDateKey(today))
  const daysSinceMonday = (today.getDay() + 6) % 7
  const mondayNumber = todayNumber - daysSinceMonday
  const sundayNumber = mondayNumber + 6

  return !results.some((result) => {
    if (result.kind !== 'reference') {
      return false
    }
    const day = dayNumber(localDay(result.at))
    return day >= mondayNumber && day <= sundayNumber
  })
}

// `today` se conserva en la firma pedida; la comparación se define respecto de la última referencia.
export function comparison(
  results: Result[],
  _today: Date,
): { before: Result; now: Result; deltaPct: number } | null {
  const refs = referencePoints(results)
  if (refs.length < 2) {
    return null
  }

  const now = refs[refs.length - 1]
  const nowDay = dayNumber(localDay(now.at))
  const mature = refs
    .slice(0, -1)
    .filter((ref) => nowDay - dayNumber(localDay(ref.at)) >= MIN_COMPARISON_DAYS)
  const before = mature.length > 0 ? mature[mature.length - 1] : refs[0]
  const deltaPct = before.wpm === 0 ? 0 : ((now.wpm - before.wpm) / before.wpm) * 100

  return { before, now, deltaPct }
}

function wpmAchievementAt(results: Result[], threshold: number): string | undefined {
  const scored = sortedByAt(
    results.filter((result) => result.kind === 'reference' || result.kind === 'mini'),
  )
  return scored.find((result) => result.wpm >= threshold)?.at
}

function streakSevenAt(sessions: SessionLog[]): string | undefined {
  const completed = sortedByAt(sessions.filter((session) => session.completed))
  const latestByDay = new Map<number, string>()

  for (const session of completed) {
    latestByDay.set(dayNumber(localDay(session.at)), session.at)
  }

  let run = 0
  let previous: number | null = null
  for (const day of [...latestByDay.keys()].sort((a, b) => a - b)) {
    run = previous !== null && day === previous + 1 ? run + 1 : 1
    if (run === STREAK_TARGET) {
      return latestByDay.get(day)
    }
    previous = day
  }

  return undefined
}

function stageAchievementAt(results: Result[], profile: Profile, threshold: number): string {
  const sorted = sortedByAt(results)
  const firstInStage = sorted.find((result) => result.stageId >= threshold)
  if (firstInStage !== undefined) {
    return firstInStage.at
  }
  if (sorted.length > 0) {
    return sorted[sorted.length - 1].at
  }
  return profile.createdAt
}

export function achievements(
  results: Result[],
  sessions: SessionLog[],
  profile: Profile,
): Achievement[] {
  const list: Achievement[] = []

  for (const { id, threshold } of WPM_ACHIEVEMENTS) {
    const at = wpmAchievementAt(results, threshold)
    list.push(
      at === undefined
        ? { id, title: ACHIEVEMENT_TITLES[id] }
        : { id, title: ACHIEVEMENT_TITLES[id], at },
    )
  }

  const streakSeven = streakSevenAt(sessions)
  list.push(
    streakSeven === undefined
      ? { id: 'streak7', title: ACHIEVEMENT_TITLES.streak7 }
      : { id: 'streak7', title: ACHIEVEMENT_TITLES.streak7, at: streakSeven },
  )

  for (const { id, stageId } of STAGE_ACHIEVEMENTS) {
    const at = profile.stageId >= stageId ? stageAchievementAt(results, profile, stageId) : undefined
    list.push(
      at === undefined
        ? { id, title: ACHIEVEMENT_TITLES[id] }
        : { id, title: ACHIEVEMENT_TITLES[id], at },
    )
  }

  return list
}
