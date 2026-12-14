import type { StatsMap } from '../domain/stats'
import {
  addResult,
  addSession,
  clearAll,
  getProfile,
  getStats,
  listResults,
  listSessions,
  saveProfile,
  saveStats,
  type Profile,
  type Result,
  type SessionLog,
} from './db'

function profile(overrides: Partial<Profile> = {}): Profile {
  return {
    createdAt: '2026-05-01T12:00:00.000Z',
    route: 'aprender',
    stageId: 1,
    difficulty: 3,
    onboarded: true,
    ...overrides,
  }
}

function result(id: string, at: string, overrides: Partial<Result> = {}): Result {
  return {
    id,
    kind: 'mini',
    at,
    stageId: 1,
    wpm: 20,
    accuracy: 0.95,
    chars: 100,
    errors: 5,
    ...overrides,
  }
}

function session(id: string, at: string, completed = true): SessionLog {
  return { id, at, completed }
}

describe('db', () => {
  beforeEach(async () => {
    await clearAll()
  })

  it('devuelve null si no hay perfil y guarda el perfil bajo la clave "me"', async () => {
    expect(await getProfile()).toBeNull()

    const first = profile()
    await saveProfile(first)
    expect(await getProfile()).toEqual(first)

    const updated = profile({ stageId: 4, route: 'tacto', difficulty: 2 })
    await saveProfile(updated)
    expect(await getProfile()).toEqual(updated)
  })

  it('devuelve un mapa vacío si no hay stats y guarda las stats bajo la clave "all"', async () => {
    expect(await getStats()).toEqual({})

    const stats: StatsMap = { a: { id: 'a', emaLatency: 200, emaError: 0.1, samples: 5 } }
    await saveStats(stats)

    expect(await getStats()).toEqual(stats)
  })

  it('añade resultados y los lista por fecha ascendente con el índice "at"', async () => {
    const later = result('r2', '2026-05-03T12:00:00.000Z')
    const earlier = result('r1', '2026-05-02T12:00:00.000Z', { kind: 'reference', wpm: 25 })

    await addResult(later)
    await addResult(earlier)

    expect(await listResults()).toEqual([earlier, later])
  })

  it('añade sesiones y las lista por fecha ascendente', async () => {
    const later = session('s2', '2026-05-03T12:00:00.000Z')
    const earlier = session('s1', '2026-05-02T12:00:00.000Z', false)

    await addSession(later)
    await addSession(earlier)

    expect(await listSessions()).toEqual([earlier, later])
  })

  it('vacía las cuatro tiendas con clearAll', async () => {
    await saveProfile(profile())
    await saveStats({ a: { id: 'a', emaLatency: 100, emaError: 0, samples: 1 } })
    await addResult(result('r1', '2026-05-02T12:00:00.000Z'))
    await addSession(session('s1', '2026-05-02T12:00:00.000Z'))

    await clearAll()

    expect(await getProfile()).toBeNull()
    expect(await getStats()).toEqual({})
    expect(await listResults()).toEqual([])
    expect(await listSessions()).toEqual([])
  })
})
