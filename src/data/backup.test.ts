import type { StatsMap } from '../domain/stats'
import { DEFAULT_SETTINGS, type Settings } from '../features/settings/SettingsContext'
import { exportData, importData } from './backup'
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

const SETTINGS_KEY = 'st.settings'

const CUSTOM_SETTINGS: Settings = {
  fontSize: 32,
  theme: 'dark',
  showKeyboard: false,
  showHands: false,
  keySound: true,
  layout: 'es',
}

const PROFILE: Profile = {
  createdAt: '2026-05-01T12:00:00.000Z',
  route: 'acelerada',
  stageId: 6,
  difficulty: 3,
  onboarded: true,
}

const STATS: StatsMap = {
  a: { id: 'a', emaLatency: 180, emaError: 0.2, samples: 12 },
  la: { id: 'la', emaLatency: 240, emaError: 0.05, samples: 6 },
}

const RESULTS: Result[] = [
  {
    id: 'r1',
    kind: 'reference',
    at: '2026-05-01T12:00:00.000Z',
    stageId: 1,
    wpm: 18,
    accuracy: 0.93,
    chars: 90,
    errors: 7,
  },
  {
    id: 'r2',
    kind: 'mini',
    at: '2026-05-02T12:00:00.000Z',
    stageId: 1,
    wpm: 21,
    accuracy: 0.96,
    chars: 105,
    errors: 4,
  },
]

const SESSIONS: SessionLog[] = [{ id: 's1', at: '2026-05-02T12:10:00.000Z', completed: true }]

function validBackup(): Record<string, unknown> {
  return {
    app: 'strongtyping',
    version: 1,
    exportedAt: '2026-05-03T12:00:00.000Z',
    profile: PROFILE,
    stats: STATS,
    results: RESULTS,
    sessions: SESSIONS,
    settings: CUSTOM_SETTINGS,
  }
}

async function seed(): Promise<void> {
  await saveProfile(PROFILE)
  await saveStats(STATS)
  for (const item of RESULTS) {
    await addResult(item)
  }
  await addSession(SESSIONS[0])
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(CUSTOM_SETTINGS))
}

async function snapshot() {
  return {
    profile: await getProfile(),
    stats: await getStats(),
    results: await listResults(),
    sessions: await listSessions(),
    settings: localStorage.getItem(SETTINGS_KEY),
  }
}

describe('backup', () => {
  beforeEach(async () => {
    await clearAll()
    localStorage.clear()
  })

  it('exporta un respaldo con la forma completa y los ajustes de localStorage', async () => {
    await seed()

    const parsed = JSON.parse(await exportData()) as Record<string, unknown>

    expect(Object.keys(parsed).sort()).toEqual([
      'app',
      'exportedAt',
      'profile',
      'results',
      'sessions',
      'settings',
      'stats',
      'version',
    ])
    expect(parsed.app).toBe('strongtyping')
    expect(parsed.version).toBe(1)
    expect(Number.isNaN(Date.parse(String(parsed.exportedAt)))).toBe(false)
    expect(parsed.profile).toEqual(PROFILE)
    expect(parsed.stats).toEqual(STATS)
    expect(parsed.results).toEqual(RESULTS)
    expect(parsed.sessions).toEqual(SESSIONS)
    expect(parsed.settings).toEqual(CUSTOM_SETTINGS)
  })

  it('exporta ajustes por defecto y perfil null cuando la base está vacía', async () => {
    const parsed = JSON.parse(await exportData())

    expect(parsed.profile).toBeNull()
    expect(parsed.stats).toEqual({})
    expect(parsed.results).toEqual([])
    expect(parsed.sessions).toEqual([])
    expect(parsed.settings).toEqual(DEFAULT_SETTINGS)
  })

  it('rechaza JSON corrupto sin tocar los datos existentes (Review Focus 3)', async () => {
    await seed()
    const before = await snapshot()

    const imported = await importData('{bad')

    expect(imported.ok).toBe(false)
    if (!imported.ok) {
      expect(imported.error.length).toBeGreaterThan(0)
    }
    expect(await snapshot()).toEqual(before)
  })

  it('rechaza un respaldo de otra versión sin tocar los datos existentes (Review Focus 3)', async () => {
    await seed()
    const before = await snapshot()

    const imported = await importData(JSON.stringify({ ...validBackup(), version: 2 }))

    expect(imported.ok).toBe(false)
    expect(await snapshot()).toEqual(before)
  })

  it.each<[string, Record<string, unknown>]>([
    ['app incorrecta', { ...validBackup(), app: 'otra' }],
    [
      'sin resultados',
      (() => {
        const backup = validBackup()
        delete backup.results
        return backup
      })(),
    ],
    ['sin ajustes', { ...validBackup(), settings: undefined }],
    ['resultado con clase inválida', { ...validBackup(), results: [{ ...RESULTS[0], kind: 'otro' }] }],
    ['resultado con precisión fuera de rango', { ...validBackup(), results: [{ ...RESULTS[0], accuracy: 2 }] }],
    ['perfil con ruta inválida', { ...validBackup(), profile: { ...PROFILE, route: 'otra' } }],
    [
      'stats con muestras negativas',
      { ...validBackup(), stats: { a: { id: 'a', emaLatency: 100, emaError: 0, samples: -1 } } },
    ],
    ['sesión con fecha inválida', { ...validBackup(), sessions: [{ id: 's1', at: 'no-es-fecha', completed: true }] }],
    ['ajustes con tema inválido', { ...validBackup(), settings: { ...CUSTOM_SETTINGS, theme: 'oscuro' } }],
    ['ajustes con tamaño fuera de rango', { ...validBackup(), settings: { ...CUSTOM_SETTINGS, fontSize: 99 } }],
  ])('rechaza un respaldo con %s sin escribir nada', async (_label, backup) => {
    await seed()
    const before = await snapshot()

    const imported = await importData(JSON.stringify(backup))

    expect(imported.ok).toBe(false)
    expect(await snapshot()).toEqual(before)
  })

  it('reemplaza todos los datos y los ajustes al importar un respaldo válido', async () => {
    await seed()
    await addResult({ ...RESULTS[0], id: 'viejo' })
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(DEFAULT_SETTINGS))

    const incoming = {
      ...validBackup(),
      profile: { ...PROFILE, stageId: 11, route: 'tacto' },
      stats: { b: { id: 'b', emaLatency: 150, emaError: 0, samples: 3 } },
      results: [{ ...RESULTS[1], id: 'nuevo', wpm: 28 }],
      sessions: [{ id: 'nueva', at: '2026-05-10T12:00:00.000Z', completed: false }],
      settings: { ...CUSTOM_SETTINGS, fontSize: 24, theme: 'light' },
    }

    const imported = await importData(JSON.stringify(incoming))

    expect(imported).toEqual({ ok: true })
    expect(await getProfile()).toEqual(incoming.profile)
    expect(await getStats()).toEqual(incoming.stats)
    expect(await listResults()).toEqual(incoming.results)
    expect(await listSessions()).toEqual(incoming.sessions)
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}')).toEqual(incoming.settings)
  })

  it('exportar, borrar todo e importar reproduce perfil, stats, resultados, sesiones y ajustes', async () => {
    await seed()
    const exported = await exportData()

    await clearAll()
    localStorage.clear()

    const imported = await importData(exported)

    expect(imported).toEqual({ ok: true })
    expect(await getProfile()).toEqual(PROFILE)
    expect(await getStats()).toEqual(STATS)
    expect(await listResults()).toEqual(RESULTS)
    expect(await listSessions()).toEqual(SESSIONS)
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}')).toEqual(CUSTOM_SETTINGS)
  })

  it('reproduce también un respaldo sin perfil', async () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(CUSTOM_SETTINGS))
    await saveStats(STATS)
    const exported = await exportData()

    await clearAll()
    localStorage.clear()

    expect(await importData(exported)).toEqual({ ok: true })
    expect(await getProfile()).toBeNull()
    expect(await getStats()).toEqual(STATS)
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}')).toEqual(CUSTOM_SETTINGS)
  })
})
