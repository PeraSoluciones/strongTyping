import { STRETCHES } from '../content/stretches'
import { DEFAULT_PROFILE_DIFFICULTY, type Profile } from '../data/db'
import { STAGES } from './curriculum'
import { afterBlock, canUnlock, planSession, stretchForDay, type Block } from './session'

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    createdAt: '2026-05-01T12:00:00.000Z',
    route: 'aprender',
    stageId: 1,
    difficulty: DEFAULT_PROFILE_DIFFICULTY,
    onboarded: true,
    ...overrides,
  }
}

function kinds(blocks: Block[]): string[] {
  return blocks.map((block) => block.kind)
}

function seconds(blocks: Block[]): number[] {
  return blocks.map((block) => block.seconds)
}

const BASE_KINDS = ['warmup', 'lesson', 'adaptive', 'pause', 'real', 'mini']
const BASE_SECONDS = [60, 180, 180, 40, 180, 60]

describe('planSession', () => {
  it('planifica la ruta aprender sin referencia semanal', () => {
    const blocks = planSession(makeProfile({ route: 'aprender' }), { referenceDue: false })

    expect(kinds(blocks)).toEqual(BASE_KINDS)
    expect(seconds(blocks)).toEqual(BASE_SECONDS)
  })

  it('antepone la prueba de referencia cuando corresponde, en todas las rutas', () => {
    for (const route of ['aprender', 'acelerada', 'tacto'] as const) {
      const blocks = planSession(makeProfile({ route }), { referenceDue: true })
      expect(blocks[0]).toEqual({ kind: 'reference', seconds: 60 })
    }
  })

  it('planifica la ruta acelerada con prueba de salto antes de la lección', () => {
    const blocks = planSession(makeProfile({ route: 'acelerada' }), { referenceDue: false })

    expect(kinds(blocks)).toEqual([
      'warmup',
      'skip',
      'lesson',
      'adaptive',
      'pause',
      'real',
      'mini',
    ])
    expect(seconds(blocks)).toEqual([60, 30, 180, 180, 40, 180, 60])
  })

  it('planifica la ruta tacto reemplazando la lección por una segunda práctica adaptativa', () => {
    const blocks = planSession(makeProfile({ route: 'tacto' }), { referenceDue: false })

    expect(kinds(blocks)).toEqual(['warmup', 'adaptive', 'adaptive', 'pause', 'real', 'mini'])
    expect(seconds(blocks)).toEqual([60, 180, 180, 40, 180, 60])
  })

  it('antepone la referencia sin alterar los bloques base', () => {
    const blocks = planSession(makeProfile({ route: 'aprender' }), { referenceDue: true })

    expect(kinds(blocks)).toEqual(['reference', ...BASE_KINDS])
    expect(seconds(blocks)).toEqual([60, ...BASE_SECONDS])
  })
})

describe('canUnlock', () => {
  const stageOne = STAGES[0]
  const stageSix = STAGES.find((stage) => stage.id === 6)!

  it('exige precisión de al menos 0.92 y la velocidad mínima de la etapa', () => {
    expect(canUnlock({ wpm: 8, accuracy: 0.92 }, stageOne)).toBe(true)
    expect(canUnlock({ wpm: 7.9, accuracy: 0.92 }, stageOne)).toBe(false)
    expect(canUnlock({ wpm: 20, accuracy: 0.91 }, stageOne)).toBe(false)
    expect(canUnlock({ wpm: 10, accuracy: 0.92 }, stageSix)).toBe(true)
    expect(canUnlock({ wpm: 9.9, accuracy: 0.93 }, stageSix)).toBe(false)
  })
})

describe('afterBlock', () => {
  const lastStage = STAGES[STAGES.length - 1]

  it('sube de etapa al superar la lección', () => {
    const profile = makeProfile({ route: 'aprender', stageId: 1, difficulty: 4 })
    const outcome = afterBlock(profile, 'lesson', { wpm: 8, accuracy: 0.92 })

    expect(outcome.profile).toEqual({ ...profile, stageId: 2 })
    expect(outcome.profile.route).toBe('aprender')
    expect(outcome.profile.difficulty).toBe(4)
    expect(outcome.event).toBe('stage-up')
  })

  it('no sube de etapa si la lección no cumple el umbral', () => {
    const profile = makeProfile({ stageId: 1 })
    const outcome = afterBlock(profile, 'lesson', { wpm: 8, accuracy: 0.919 })

    expect(outcome.profile).toEqual(profile)
    expect(outcome.event).toBeUndefined()
  })

  it('al superar el último bloque de la etapa 19 cambia a tacto y emite course-complete', () => {
    expect(lastStage.id).toBe(19)

    for (const [route, kind] of [
      ['aprender', 'lesson'],
      ['acelerada', 'skip'],
    ] as const) {
      const profile = makeProfile({ route, stageId: 19 })
      const outcome = afterBlock(profile, kind, { wpm: 12, accuracy: 0.92 })

      expect(outcome.profile).toEqual({ ...profile, route: 'tacto', stageId: 19 })
      expect(outcome.event).toBe('course-complete')
    }
  })

  it('en la etapa 19 no completa el curso si no se cumple el umbral', () => {
    const profile = makeProfile({ route: 'aprender', stageId: 19 })
    const outcome = afterBlock(profile, 'lesson', { wpm: 11.9, accuracy: 0.92 })

    expect(outcome.profile).toEqual(profile)
    expect(outcome.event).toBeUndefined()
  })

  it('si la ruta ya es tacto no vuelve a emitir course-complete', () => {
    const profile = makeProfile({ route: 'tacto', stageId: 19 })
    const outcome = afterBlock(profile, 'lesson', { wpm: 100, accuracy: 1 })

    expect(outcome.profile).toEqual(profile)
    expect(outcome.event).toBeUndefined()
  })

  it('permite llegar hasta la etapa 19 desde la 18', () => {
    const profile = makeProfile({ stageId: 18 })
    const outcome = afterBlock(profile, 'lesson', { wpm: 50, accuracy: 1 })

    expect(outcome.profile.stageId).toBe(19)
    expect(outcome.event).toBe('stage-up')
  })

  it('marca la prueba de salto superada y avanza de etapa', () => {
    const profile = makeProfile({ route: 'acelerada', stageId: 3 })
    const outcome = afterBlock(profile, 'skip', { wpm: 8, accuracy: 0.95 })

    expect(outcome.profile.stageId).toBe(4)
    expect(outcome.event).toBe('skipped')
  })

  it('no avanza si la prueba de salto falla', () => {
    const profile = makeProfile({ route: 'acelerada', stageId: 3 })
    const outcome = afterBlock(profile, 'skip', { wpm: 7.9, accuracy: 0.99 })

    expect(outcome.profile).toEqual(profile)
    expect(outcome.event).toBeUndefined()
  })

  it('ajusta la dificultad tras la práctica adaptativa', () => {
    const profile = makeProfile({ difficulty: 3 })

    expect(afterBlock(profile, 'adaptive', { wpm: 20, accuracy: 0.89 }).profile.difficulty).toBe(2)
    expect(afterBlock(profile, 'adaptive', { wpm: 20, accuracy: 0.92 }).profile.difficulty).toBe(3)
    expect(afterBlock(profile, 'adaptive', { wpm: 20, accuracy: 0.96 }).profile.difficulty).toBe(4)
    expect(afterBlock(profile, 'adaptive', { wpm: 20, accuracy: 0.92 }).event).toBeUndefined()
  })

  it('mantiene el perfil intacto en los demás bloques', () => {
    const profile = makeProfile({ stageId: 5, difficulty: 2 })

    for (const kind of ['reference', 'warmup', 'real', 'mini', 'pause'] as const) {
      const outcome = afterBlock(profile, kind, { wpm: 50, accuracy: 1 })
      expect(outcome.profile).toEqual(profile)
      expect(outcome.event).toBeUndefined()
    }
  })
})

describe('stretchForDay', () => {
  it('rota el estiramiento día a día y vuelve a empezar tras la lista', () => {
    const start = stretchForDay(new Date(2026, 4, 20, 9, 0, 0))
    const sameDay = stretchForDay(new Date(2026, 4, 20, 22, 30, 0))
    const nextDay = stretchForDay(new Date(2026, 4, 21, 9, 0, 0))
    const nextCycle = stretchForDay(new Date(2026, 4, 20 + STRETCHES.length, 9, 0, 0))

    expect(sameDay).toBe(start)
    expect(nextDay).not.toBe(start)
    expect(nextCycle).toBe(start)
  })
})
