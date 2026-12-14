import { act, render, waitFor } from '@testing-library/react'
import { useEffect } from 'react'
import type { StatsMap } from '../domain/stats'
import { AppDataProvider, useAppData } from './AppDataContext'
import {
  addResult as addResultToDb,
  addSession as addSessionToDb,
  clearAll,
  getProfile,
  getStats,
  listResults,
  listSessions,
  saveProfile as saveProfileToDb,
  saveStats as saveStatsToDb,
  type Profile,
  type Result,
  type SessionLog,
} from './db'

type AppDataValue = ReturnType<typeof useAppData>

let latest: AppDataValue | null = null

function Probe() {
  const data = useAppData()

  useEffect(() => {
    latest = data
  }, [data])

  return <output data-testid="ready">{String(data.ready)}</output>
}

function current(): AppDataValue {
  if (latest === null) {
    throw new Error('El componente de prueba no está montado')
  }
  return latest
}

async function renderProvider(): Promise<AppDataValue> {
  latest = null
  render(
    <AppDataProvider>
      <Probe />
    </AppDataProvider>,
  )
  await waitFor(() => {
    expect(current().ready).toBe(true)
  })
  return current()
}

const PROFILE: Profile = {
  createdAt: '2026-05-01T12:00:00.000Z',
  route: 'tacto',
  stageId: 19,
  difficulty: 4,
  onboarded: true,
}

const STATS: StatsMap = { f: { id: 'f', emaLatency: 150, emaError: 0, samples: 8 } }

const RESULT: Result = {
  id: 'r1',
  kind: 'reference',
  at: '2026-05-01T12:00:00.000Z',
  stageId: 1,
  wpm: 20,
  accuracy: 0.95,
  chars: 100,
  errors: 5,
}

const SESSION: SessionLog = { id: 's1', at: '2026-05-01T12:05:00.000Z', completed: true }

describe('AppDataContext', () => {
  beforeEach(async () => {
    await clearAll()
    latest = null
  })

  it('parte vacío y listo cuando no hay datos guardados', async () => {
    const data = await renderProvider()

    expect(data.profile).toBeNull()
    expect(data.stats).toEqual({})
    expect(data.results).toEqual([])
    expect(data.sessions).toEqual([])
    expect(data.ready).toBe(true)
  })

  it('carga perfil, stats, resultados y sesiones al montar', async () => {
    await saveProfileToDb(PROFILE)
    await saveStatsToDb(STATS)
    await addResultToDb(RESULT)
    await addSessionToDb(SESSION)

    const data = await renderProvider()

    expect(data.profile).toEqual(PROFILE)
    expect(data.stats).toEqual(STATS)
    expect(data.results).toEqual([RESULT])
    expect(data.sessions).toEqual([SESSION])
  })

  it('guarda perfil y stats, y recarga el estado desde la base', async () => {
    await renderProvider()
    const profile: Profile = {
      createdAt: '2026-05-01T12:00:00.000Z',
      route: 'aprender',
      stageId: 2,
      difficulty: 3,
      onboarded: true,
    }
    const stats: StatsMap = { j: { id: 'j', emaLatency: 210, emaError: 0.1, samples: 10 } }

    await act(async () => {
      await current().saveProfile(profile)
    })
    expect(current().profile).toEqual(profile)
    expect(await getProfile()).toEqual(profile)

    await act(async () => {
      await current().saveStats(stats)
    })
    expect(current().stats).toEqual(stats)
    expect(await getStats()).toEqual(stats)
  })

  it('añade resultados y sesiones con id y fecha generados', async () => {
    await renderProvider()
    const created: { result?: Result; session?: SessionLog } = {}

    await act(async () => {
      created.result = await current().addResult({
        kind: 'mini',
        stageId: 1,
        wpm: 22,
        accuracy: 0.94,
        chars: 110,
        errors: 6,
      })
      created.session = await current().addSession({ completed: true })
    })

    const { result, session } = created
    if (result === undefined || session === undefined) {
      throw new Error('No se crearon los registros')
    }

    expect(result.id.length).toBeGreaterThan(0)
    expect(Number.isNaN(Date.parse(result.at))).toBe(false)
    expect(result).toMatchObject({
      kind: 'mini',
      stageId: 1,
      wpm: 22,
      accuracy: 0.94,
      chars: 110,
      errors: 6,
    })
    expect(session.id.length).toBeGreaterThan(0)
    expect(session.completed).toBe(true)
    expect(result.id).not.toBe(session.id)
    expect(current().results).toEqual([result])
    expect(current().sessions).toEqual([session])
    expect(await listResults()).toEqual([result])
    expect(await listSessions()).toEqual([session])
  })

  it('vacía todos los datos y recarga el estado', async () => {
    await saveProfileToDb(PROFILE)
    await addResultToDb(RESULT)
    await addSessionToDb(SESSION)
    await renderProvider()

    await act(async () => {
      await current().clearAll()
    })

    expect(current().profile).toBeNull()
    expect(current().stats).toEqual({})
    expect(current().results).toEqual([])
    expect(current().sessions).toEqual([])
    expect(await getProfile()).toBeNull()
    expect(await listResults()).toEqual([])
    expect(await listSessions()).toEqual([])
  })

  it('recarga los datos modificados directamente en la base', async () => {
    await renderProvider()
    expect(current().results).toEqual([])

    await addResultToDb(RESULT)
    await act(async () => {
      await current().reload()
    })

    expect(current().results).toEqual([RESULT])
  })
})
