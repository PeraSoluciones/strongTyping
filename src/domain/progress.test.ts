import type { Profile, Result, ResultKind, SessionLog } from '../data/db'
import {
  achievements,
  comparison,
  dailyPoints,
  localDay,
  referenceDue,
  referencePoints,
  streak,
  type Achievement,
} from './progress'

let nextId = 1

function localIso(year: number, month: number, day: number, hour = 12, minute = 0): string {
  return new Date(year, month - 1, day, hour, minute).toISOString()
}

function result(kind: ResultKind, at: string, overrides: Partial<Result> = {}): Result {
  return {
    id: `r${nextId++}`,
    kind,
    at,
    stageId: 1,
    wpm: 20,
    accuracy: 0.95,
    chars: 100,
    errors: 5,
    ...overrides,
  }
}

function sessionAt(
  year: number,
  month: number,
  day: number,
  hour = 12,
  minute = 0,
  completed = true,
): SessionLog {
  return {
    id: `s${nextId++}`,
    at: localIso(year, month, day, hour, minute),
    completed,
  }
}

describe('localDay', () => {
  it('usa la fecha local y no la UTC al cruzar la medianoche (Review Focus 4)', () => {
    const beforeMidnight = new Date(2026, 0, 15, 23, 50)
    const afterMidnight = new Date(2026, 0, 16, 0, 10)

    // Con TZ America/Santiago (UTC-3 en enero) ambos instantes caen el mismo día UTC.
    expect(beforeMidnight.toISOString()).toBe('2026-01-16T02:50:00.000Z')
    expect(afterMidnight.toISOString()).toBe('2026-01-16T03:10:00.000Z')
    expect(localDay(beforeMidnight.toISOString())).toBe('2026-01-15')
    expect(localDay(afterMidnight.toISOString())).toBe('2026-01-16')
  })

  it('formatea con dos dígitos en mes y día', () => {
    expect(localDay(localIso(2026, 1, 5))).toBe('2026-01-05')
  })
})

describe('dailyPoints', () => {
  it('toma la primera mini de cada día local en orden cronológico', () => {
    const firstDayMorning = result('mini', localIso(2026, 2, 3, 9, 0), { wpm: 18 })
    const firstDayEvening = result('mini', localIso(2026, 2, 3, 18, 0), { wpm: 24 })
    const secondDay = result('mini', localIso(2026, 2, 4, 10, 0), { wpm: 22 })
    const reference = result('reference', localIso(2026, 2, 3, 8, 0), { wpm: 30 })
    const lesson = result('lesson', localIso(2026, 2, 4, 9, 0), { wpm: 30 })

    expect(dailyPoints([secondDay, firstDayEvening, reference, firstDayMorning, lesson])).toEqual([
      firstDayMorning,
      secondDay,
    ])
  })

  it('separa dos mini del mismo día UTC pero distinto día local (Review Focus 4)', () => {
    const beforeMidnight = result('mini', localIso(2026, 1, 15, 23, 50), { wpm: 20 })
    const afterMidnight = result('mini', localIso(2026, 1, 16, 0, 10), { wpm: 25 })

    expect(beforeMidnight.at).toBe('2026-01-16T02:50:00.000Z')
    expect(afterMidnight.at).toBe('2026-01-16T03:10:00.000Z')
    expect(dailyPoints([afterMidnight, beforeMidnight])).toEqual([beforeMidnight, afterMidnight])
  })

  it('devuelve una lista vacía sin mini-pruebas', () => {
    expect(dailyPoints([])).toEqual([])
    expect(dailyPoints([result('reference', localIso(2026, 2, 3))])).toEqual([])
  })
})

describe('referencePoints', () => {
  it('devuelve todas las referencias en orden cronológico', () => {
    const later = result('reference', localIso(2026, 2, 10), { wpm: 28 })
    const earlier = result('reference', localIso(2026, 2, 3), { wpm: 24 })
    const mini = result('mini', localIso(2026, 2, 4), { wpm: 30 })

    expect(referencePoints([later, mini, earlier])).toEqual([earlier, later])
  })

  it('devuelve una lista vacía sin referencias', () => {
    expect(referencePoints([])).toEqual([])
  })
})

describe('streak', () => {
  const today = new Date(2026, 4, 20, 15, 30)

  it('cuenta sesiones completas de hoy, ayer y anteayer', () => {
    const sessions = [sessionAt(2026, 5, 20), sessionAt(2026, 5, 19), sessionAt(2026, 5, 18)]
    expect(streak(sessions, today)).toBe(3)
  })

  it('devuelve 0 si el último día completo fue anteayer', () => {
    expect(streak([sessionAt(2026, 5, 18)], today)).toBe(0)
  })

  it('ignora las sesiones incompletas', () => {
    const sessions = [
      sessionAt(2026, 5, 20, 12, 0, true),
      sessionAt(2026, 5, 19, 12, 0, false),
      sessionAt(2026, 5, 18, 12, 0, true),
    ]
    expect(streak(sessions, today)).toBe(1)
    expect(streak([sessionAt(2026, 5, 20, 12, 0, false), sessionAt(2026, 5, 19)], today)).toBe(1)
  })

  it('cuenta una racha que termina ayer si hoy aún no hay sesión', () => {
    const sessions = [sessionAt(2026, 5, 19), sessionAt(2026, 5, 18), sessionAt(2026, 5, 17)]
    expect(streak(sessions, today)).toBe(3)
  })

  it('no cuenta dos veces el mismo día', () => {
    const sessions = [
      sessionAt(2026, 5, 20, 9),
      sessionAt(2026, 5, 20, 19),
      sessionAt(2026, 5, 19),
    ]
    expect(streak(sessions, today)).toBe(2)
  })

  it('usa días locales y no UTC en el cambio de día', () => {
    // 19 y 20 de mayo a las 23:50 y 00:10 hora de Santiago (UTC-4) caen el mismo día UTC.
    const late = sessionAt(2026, 5, 19, 23, 50)
    const early = sessionAt(2026, 5, 20, 0, 10)
    expect(late.at).toBe('2026-05-20T03:50:00.000Z')
    expect(early.at).toBe('2026-05-20T04:10:00.000Z')
    expect(streak([late, early, sessionAt(2026, 5, 18)], new Date(2026, 4, 20, 8, 0))).toBe(3)
  })

  it('devuelve 0 sin sesiones', () => {
    expect(streak([], today)).toBe(0)
  })
})

describe('referenceDue', () => {
  const wednesday = new Date(2026, 4, 20, 12, 0) // miércoles 20 de mayo de 2026

  it('es false si ya hay una referencia esta semana (lunes a domingo)', () => {
    const monday = result('reference', localIso(2026, 5, 18, 12, 0))
    expect(referenceDue([monday], wednesday)).toBe(false)
    expect(referenceDue([monday], new Date(2026, 4, 24, 23, 0))).toBe(false)
  })

  it('es true si la última referencia es del domingo pasado', () => {
    const lastSunday = result('reference', localIso(2026, 5, 17, 12, 0))
    expect(referenceDue([lastSunday], wednesday)).toBe(true)
  })

  it('es true sin referencias y false con otras clases de resultado', () => {
    expect(referenceDue([], wednesday)).toBe(true)
    const mini = result('mini', localIso(2026, 5, 19, 12, 0))
    expect(referenceDue([mini], wednesday)).toBe(true)
  })

  it('respeta el límite local del domingo a la medianoche', () => {
    // Domingo 17 a las 23:50 y lunes 18 a las 00:10 hora de Santiago caen el 18 en UTC.
    const lastSunday = result('reference', localIso(2026, 5, 17, 23, 50))
    expect(lastSunday.at).toBe('2026-05-18T03:50:00.000Z')
    expect(referenceDue([lastSunday], new Date(2026, 4, 18, 0, 10))).toBe(true)

    const monday = result('reference', localIso(2026, 5, 18, 0, 5))
    expect(referenceDue([monday], new Date(2026, 4, 18, 0, 10))).toBe(false)
  })
})

describe('comparison', () => {
  const day0 = new Date(2026, 0, 5, 10, 0)
  const day21 = new Date(2026, 0, 26, 10, 0)

  it('compara la última referencia con la más reciente de al menos 14 días', () => {
    const first = result('reference', day0.toISOString(), { wpm: 18 })
    const last = result('reference', day21.toISOString(), { wpm: 27 })

    const compared = comparison([last, first], day21)

    expect(compared).toEqual({ before: first, now: last, deltaPct: 50 })
    expect(compared?.deltaPct).toBe(50)
  })

  it('devuelve null con menos de dos referencias', () => {
    expect(comparison([], day21)).toBeNull()
    expect(comparison([result('reference', day0.toISOString(), { wpm: 18 })], day21)).toBeNull()
    const mini = result('mini', day21.toISOString(), { wpm: 30 })
    expect(comparison([result('reference', day0.toISOString()), mini], day21)).toBeNull()
  })

  it('elige la referencia más reciente con al menos 14 días de antigüedad', () => {
    const refs = [
      result('reference', new Date(2026, 0, 5, 10).toISOString(), { wpm: 10 }),
      result('reference', new Date(2026, 0, 10, 10).toISOString(), { wpm: 15 }),
      result('reference', new Date(2026, 0, 15, 10).toISOString(), { wpm: 20 }),
      result('reference', new Date(2026, 0, 26, 10).toISOString(), { wpm: 30 }),
    ]

    const compared = comparison(refs, new Date(2026, 0, 26, 12))

    expect(compared?.now).toBe(refs[3])
    expect(compared?.before).toBe(refs[1])
    expect(compared?.deltaPct).toBe(100)
  })

  it('acepta una antigüedad de exactamente 14 días', () => {
    const first = result('reference', new Date(2026, 0, 5, 10).toISOString(), { wpm: 20 })
    const middle = result('reference', new Date(2026, 0, 12, 10).toISOString(), { wpm: 25 })
    const last = result('reference', new Date(2026, 0, 19, 10).toISOString(), { wpm: 30 })

    const compared = comparison([first, middle, last], new Date(2026, 0, 19, 12))

    expect(compared?.before).toBe(first)
    expect(compared?.deltaPct).toBe(50)
  })

  it('usa la primera referencia si ninguna tiene 14 días de antigüedad', () => {
    const first = result('reference', new Date(2026, 0, 5, 10).toISOString(), { wpm: 10 })
    const second = result('reference', new Date(2026, 0, 15, 10).toISOString(), { wpm: 20 })

    const compared = comparison([first, second], new Date(2026, 0, 15, 12))

    expect(compared?.before).toBe(first)
    expect(compared?.now).toBe(second)
    expect(compared?.deltaPct).toBe(100)
  })
})

describe('achievements', () => {
  const IDS = [
    'wpm20',
    'wpm30',
    'wpm40',
    'streak7',
    'row-home',
    'row-top',
    'row-bottom',
    'all-letters',
  ]

  function profileAt(stageId: number, overrides: Partial<Profile> = {}): Profile {
    return {
      createdAt: localIso(2026, 0, 1),
      route: 'aprender',
      stageId,
      difficulty: 3,
      onboarded: true,
      ...overrides,
    }
  }

  function earnedAt(list: Achievement[], id: string): string | undefined {
    return list.find((achievement) => achievement.id === id)?.at
  }

  function completedDays(fromDay: number, count: number): SessionLog[] {
    return Array.from({ length: count }, (_, index) => sessionAt(2026, 3, fromDay + index))
  }

  it('devuelve los ocho logros en orden, con título y sin fecha si están pendientes', () => {
    const list = achievements([], [], profileAt(1))

    expect(list.map((achievement) => achievement.id)).toEqual(IDS)
    for (const achievement of list) {
      expect(achievement.title.length).toBeGreaterThan(0)
      expect(achievement.at).toBeUndefined()
    }
  })

  it('obtiene los logros de PPM con referencias o mini-pruebas', () => {
    const lowRef = result('reference', localIso(2026, 0, 4), { wpm: 10 })
    const ref25 = result('reference', localIso(2026, 0, 5), { wpm: 25 })
    const mini35 = result('mini', localIso(2026, 0, 6), { wpm: 35 })
    const lesson50 = result('lesson', localIso(2026, 0, 7), { wpm: 50 })

    const list = achievements([mini35, lesson50, ref25, lowRef], [], profileAt(1))

    expect(earnedAt(list, 'wpm20')).toBe(ref25.at)
    expect(earnedAt(list, 'wpm30')).toBe(mini35.at)
    expect(earnedAt(list, 'wpm40')).toBeUndefined()
  })

  it('no obtiene logros de PPM con prácticas que no son referencia ni mini', () => {
    const results = [
      result('free', localIso(2026, 0, 5), { wpm: 50 }),
      result('adaptive', localIso(2026, 0, 6), { wpm: 45 }),
      result('lesson', localIso(2026, 0, 7), { wpm: 60 }),
      result('warmup', localIso(2026, 0, 8), { wpm: 55 }),
    ]

    const list = achievements(results, [], profileAt(1))

    expect(earnedAt(list, 'wpm20')).toBeUndefined()
    expect(earnedAt(list, 'wpm30')).toBeUndefined()
    expect(earnedAt(list, 'wpm40')).toBeUndefined()
  })

  it('desbloquea los tres hitos de PPM con una mini de 45 PPM', () => {
    const mini = result('mini', localIso(2026, 0, 6), { wpm: 45 })
    const list = achievements([mini], [], profileAt(1))

    expect(earnedAt(list, 'wpm20')).toBe(mini.at)
    expect(earnedAt(list, 'wpm30')).toBe(mini.at)
    expect(earnedAt(list, 'wpm40')).toBe(mini.at)
  })

  it('considera cumplido el umbral exacto de 20 PPM', () => {
    const exact = result('reference', localIso(2026, 0, 5), { wpm: 20 })
    expect(earnedAt(achievements([exact], [], profileAt(1)), 'wpm20')).toBe(exact.at)

    const almost = result('reference', localIso(2026, 0, 6), { wpm: 19.9 })
    expect(earnedAt(achievements([almost], [], profileAt(1)), 'wpm20')).toBeUndefined()
  })

  it('obtiene 7 días seguidos en la séptima sesión completa', () => {
    const sessions = completedDays(1, 8)
    const list = achievements([], sessions, profileAt(1))

    expect(earnedAt(list, 'streak7')).toBe(sessions[6].at)
  })

  it('no obtiene la racha de 7 con 6 días, un hueco o sesiones incompletas', () => {
    expect(earnedAt(achievements([], completedDays(1, 6), profileAt(1)), 'streak7')).toBeUndefined()

    const withGap = [...completedDays(1, 5), sessionAt(2026, 3, 7), sessionAt(2026, 3, 8)]
    expect(earnedAt(achievements([], withGap, profileAt(1)), 'streak7')).toBeUndefined()

    const withIncomplete = [
      ...completedDays(1, 4),
      sessionAt(2026, 3, 5, 12, 0, false),
      sessionAt(2026, 3, 6),
      sessionAt(2026, 3, 7),
      sessionAt(2026, 3, 8),
      sessionAt(2026, 3, 9),
    ]
    expect(earnedAt(achievements([], withIncomplete, profileAt(1)), 'streak7')).toBeUndefined()

    const duplicates = [1, 2, 3, 4].flatMap((day) => [
      sessionAt(2026, 3, day),
      sessionAt(2026, 3, day, 18),
    ])
    expect(earnedAt(achievements([], duplicates, profileAt(1)), 'streak7')).toBeUndefined()
  })

  it('desbloquea logros de filas según la etapa del perfil', () => {
    const stageIds = ['row-home', 'row-top', 'row-bottom', 'all-letters']
    const cases: [number, string[]][] = [
      [5, []],
      [6, ['row-home']],
      [10, ['row-home']],
      [11, ['row-home', 'row-top']],
      [15, ['row-home', 'row-top']],
      [16, ['row-home', 'row-top', 'row-bottom']],
      [17, ['row-home', 'row-top', 'row-bottom', 'all-letters']],
    ]

    for (const [stageId, expected] of cases) {
      const list = achievements([], [], profileAt(stageId))
      const earned = stageIds.filter((id) => earnedAt(list, id) !== undefined)
      expect(earned).toEqual(expected)
    }
  })

  it('fecha los logros de fila con el primer resultado de esa etapa o con el alta', () => {
    const createdAt = localIso(2026, 0, 1)
    const profile = profileAt(6, { createdAt })

    expect(earnedAt(achievements([], [], profile), 'row-home')).toBe(createdAt)

    const lessonStage5 = result('lesson', localIso(2026, 0, 10), { stageId: 5 })
    expect(earnedAt(achievements([lessonStage5], [], profile), 'row-home')).toBe(lessonStage5.at)

    const warmupStage6 = result('warmup', localIso(2026, 0, 11), { stageId: 6 })
    expect(earnedAt(achievements([warmupStage6, lessonStage5], [], profile), 'row-home')).toBe(
      warmupStage6.at,
    )
  })
})
