import { openDB, type DBSchema } from 'idb'
import type { Difficulty } from '../domain/generator'
import type { StatsMap } from '../domain/stats'

export type Route = 'aprender' | 'acelerada' | 'tacto'

export type Profile = {
  createdAt: string
  route: Route
  stageId: number
  difficulty: Difficulty
  onboarded: boolean
}

export type ResultKind =
  | 'reference'
  | 'mini'
  | 'lesson'
  | 'skip'
  | 'adaptive'
  | 'real'
  | 'warmup'
  | 'free'

export type Result = {
  id: string
  kind: ResultKind
  at: string
  stageId: number
  wpm: number
  accuracy: number
  chars: number
  errors: number
}

export type SessionLog = {
  id: string
  at: string
  completed: boolean
}

export type StoredData = {
  profile: Profile | null
  stats: StatsMap
  results: Result[]
  sessions: SessionLog[]
}

// Dificultad inicial de un perfil nuevo, antes de que el motor adaptativo la ajuste.
export const DEFAULT_PROFILE_DIFFICULTY: Difficulty = 3

interface StrongTypingDB extends DBSchema {
  profile: { key: string; value: Profile }
  stats: { key: string; value: StatsMap }
  results: { key: string; value: Result; indexes: { at: string } }
  sessions: { key: string; value: SessionLog }
}

const DB_NAME = 'strongtyping'
const DB_VERSION = 1
const PROFILE_KEY = 'me'
const STATS_KEY = 'all'
const STORES = ['profile', 'stats', 'results', 'sessions'] as const

const dbPromise = openDB<StrongTypingDB>(DB_NAME, DB_VERSION, {
  upgrade(db) {
    db.createObjectStore('profile')
    db.createObjectStore('stats')
    const results = db.createObjectStore('results', { keyPath: 'id' })
    results.createIndex('at', 'at')
    db.createObjectStore('sessions', { keyPath: 'id' })
  },
})

export async function getProfile(): Promise<Profile | null> {
  const db = await dbPromise
  return (await db.get('profile', PROFILE_KEY)) ?? null
}

export async function saveProfile(profile: Profile): Promise<void> {
  const db = await dbPromise
  await db.put('profile', profile, PROFILE_KEY)
}

export async function getStats(): Promise<StatsMap> {
  const db = await dbPromise
  return (await db.get('stats', STATS_KEY)) ?? {}
}

export async function saveStats(stats: StatsMap): Promise<void> {
  const db = await dbPromise
  await db.put('stats', stats, STATS_KEY)
}

export async function addResult(result: Result): Promise<void> {
  const db = await dbPromise
  await db.put('results', result)
}

export async function listResults(): Promise<Result[]> {
  const db = await dbPromise
  return db.getAllFromIndex('results', 'at')
}

export async function addSession(session: SessionLog): Promise<void> {
  const db = await dbPromise
  await db.put('sessions', session)
}

export async function listSessions(): Promise<SessionLog[]> {
  const db = await dbPromise
  const sessions = await db.getAll('sessions')
  return sessions.sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
}

export async function clearAll(): Promise<void> {
  const db = await dbPromise
  const tx = db.transaction(STORES, 'readwrite')
  for (const store of STORES) {
    await tx.objectStore(store).clear()
  }
  await tx.done
}

// Reemplaza las cuatro tiendas en una sola transacción para que una importación sea atómica.
export async function replaceAll(data: StoredData): Promise<void> {
  const db = await dbPromise
  const tx = db.transaction(STORES, 'readwrite')
  const profiles = tx.objectStore('profile')
  const stats = tx.objectStore('stats')
  const results = tx.objectStore('results')
  const sessions = tx.objectStore('sessions')

  for (const store of STORES) {
    await tx.objectStore(store).clear()
  }
  if (data.profile !== null) {
    await profiles.put(data.profile, PROFILE_KEY)
  }
  await stats.put(data.stats, STATS_KEY)
  for (const result of data.results) {
    await results.put(result)
  }
  for (const session of data.sessions) {
    await sessions.put(session)
  }
  await tx.done
}
