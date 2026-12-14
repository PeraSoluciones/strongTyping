import { STAGES } from '../domain/curriculum'
import type { StatsMap } from '../domain/stats'
import { DEFAULT_SETTINGS, type Settings } from '../features/settings/SettingsContext'
import {
  getProfile,
  getStats,
  listResults,
  listSessions,
  replaceAll,
  type Profile,
  type Result,
  type ResultKind,
  type Route,
  type SessionLog,
} from './db'

const SETTINGS_STORAGE_KEY = 'st.settings'
const BACKUP_APP = 'strongtyping'
const BACKUP_VERSION = 1
const MIN_FONT_SIZE = 20
const MAX_FONT_SIZE = 32
const MAX_DIFFICULTY = 5

const ROUTES: Route[] = ['aprender', 'acelerada', 'tacto']
const RESULT_KINDS: ResultKind[] = [
  'reference',
  'mini',
  'lesson',
  'skip',
  'adaptive',
  'real',
  'warmup',
  'free',
]
const STAGE_IDS = new Set(STAGES.map((stage) => stage.id))

const INVALID_ERROR = 'El archivo no es un respaldo válido de strongTyping.'
const VERSION_ERROR = 'El respaldo pertenece a otra versión de strongTyping.'
const WRITE_ERROR = 'No pudimos guardar los datos del respaldo. Intenta de nuevo.'

export type BackupFile = {
  app: typeof BACKUP_APP
  version: typeof BACKUP_VERSION
  exportedAt: string
  profile: Profile | null
  stats: StatsMap
  results: Result[]
  sessions: SessionLog[]
  settings: Settings
}

export type ImportResult = { ok: true } | { ok: false; error: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

function isDateString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && !Number.isNaN(Date.parse(value))
}

function isOneOf<T extends string>(value: unknown, options: readonly T[]): value is T {
  return typeof value === 'string' && (options as readonly string[]).includes(value)
}

function isStageId(value: unknown): value is number {
  return typeof value === 'number' && STAGE_IDS.has(value)
}

function isProfile(value: unknown): value is Profile {
  if (!isRecord(value)) {
    return false
  }
  return (
    isDateString(value.createdAt) &&
    isOneOf(value.route, ROUTES) &&
    isStageId(value.stageId) &&
    isIntegerInRange(value.difficulty, 1, MAX_DIFFICULTY) &&
    typeof value.onboarded === 'boolean'
  )
}

function isKeyStat(value: unknown): boolean {
  if (!isRecord(value)) {
    return false
  }
  return (
    typeof value.id === 'string' &&
    isFiniteNumber(value.emaLatency) &&
    value.emaLatency >= 0 &&
    isFiniteNumber(value.emaError) &&
    value.emaError >= 0 &&
    value.emaError <= 1 &&
    isCount(value.samples)
  )
}

function isStats(value: unknown): value is StatsMap {
  return isRecord(value) && Object.values(value).every(isKeyStat)
}

function isResult(value: unknown): value is Result {
  if (!isRecord(value)) {
    return false
  }
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    isOneOf(value.kind, RESULT_KINDS) &&
    isDateString(value.at) &&
    isStageId(value.stageId) &&
    isFiniteNumber(value.wpm) &&
    value.wpm >= 0 &&
    isFiniteNumber(value.accuracy) &&
    value.accuracy >= 0 &&
    value.accuracy <= 1 &&
    isCount(value.chars) &&
    isCount(value.errors)
  )
}

function isSession(value: unknown): value is SessionLog {
  if (!isRecord(value)) {
    return false
  }
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    isDateString(value.at) &&
    typeof value.completed === 'boolean'
  )
}

function isSettings(value: unknown): value is Settings {
  if (!isRecord(value)) {
    return false
  }
  return (
    isFiniteNumber(value.fontSize) &&
    value.fontSize >= MIN_FONT_SIZE &&
    value.fontSize <= MAX_FONT_SIZE &&
    (value.theme === 'light' || value.theme === 'dark') &&
    typeof value.showKeyboard === 'boolean' &&
    typeof value.showHands === 'boolean' &&
    typeof value.keySound === 'boolean' &&
    (value.layout === 'latam' || value.layout === 'es')
  )
}

function isBackup(value: unknown): value is BackupFile {
  if (!isRecord(value)) {
    return false
  }
  return (
    value.app === BACKUP_APP &&
    value.version === BACKUP_VERSION &&
    isDateString(value.exportedAt) &&
    (value.profile === null || isProfile(value.profile)) &&
    isStats(value.stats) &&
    Array.isArray(value.results) &&
    value.results.every(isResult) &&
    Array.isArray(value.sessions) &&
    value.sessions.every(isSession) &&
    isSettings(value.settings)
  )
}

function readSettingsForExport(): Settings {
  try {
    const stored = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (stored === null) {
      return DEFAULT_SETTINGS
    }
    const parsed: unknown = JSON.parse(stored)
    return isSettings(parsed) ? parsed : DEFAULT_SETTINGS
  } catch {
    return DEFAULT_SETTINGS
  }
}

export async function exportData(): Promise<string> {
  const [profile, stats, results, sessions] = await Promise.all([
    getProfile(),
    getStats(),
    listResults(),
    listSessions(),
  ])
  const backup: BackupFile = {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    profile,
    stats,
    results,
    sessions,
    settings: readSettingsForExport(),
  }
  return JSON.stringify(backup, null, 2)
}

export async function importData(json: string): Promise<ImportResult> {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return { ok: false, error: INVALID_ERROR }
  }
  if (!isRecord(parsed) || parsed.app !== BACKUP_APP) {
    return { ok: false, error: INVALID_ERROR }
  }
  if (typeof parsed.version !== 'number') {
    return { ok: false, error: INVALID_ERROR }
  }
  if (parsed.version !== BACKUP_VERSION) {
    return { ok: false, error: VERSION_ERROR }
  }
  if (!isBackup(parsed)) {
    return { ok: false, error: INVALID_ERROR }
  }

  try {
    await replaceAll({
      profile: parsed.profile,
      stats: parsed.stats,
      results: parsed.results,
      sessions: parsed.sessions,
    })
  } catch {
    return { ok: false, error: WRITE_ERROR }
  }

  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(parsed.settings))
  } catch {
    // Los datos ya quedaron importados; sin localStorage los ajustes siguen con los valores por defecto.
  }

  return { ok: true }
}
