import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { StatsMap } from '../domain/stats'
import {
  addResult as persistResult,
  addSession as persistSession,
  clearAll as clearStoredData,
  getProfile,
  getStats,
  listResults,
  listSessions,
  saveProfile as persistProfile,
  saveStats as persistStats,
  type Profile,
  type Result,
  type SessionLog,
} from './db'

export type NewResult = Omit<Result, 'id' | 'at'>

export type NewSession = {
  completed: boolean
}

type AppData = {
  profile: Profile | null
  stats: StatsMap
  results: Result[]
  sessions: SessionLog[]
}

type AppDataContextValue = AppData & {
  ready: boolean
  reload: () => Promise<void>
  saveProfile: (profile: Profile) => Promise<void>
  saveStats: (stats: StatsMap) => Promise<void>
  addResult: (input: NewResult) => Promise<Result>
  addSession: (input: NewSession) => Promise<SessionLog>
  clearAll: () => Promise<void>
}

type Snapshot = AppData & { ready: boolean }

const INITIAL_SNAPSHOT: Snapshot = {
  profile: null,
  stats: {},
  results: [],
  sessions: [],
  ready: false,
}

const AppDataContext = createContext<AppDataContextValue | null>(null)

async function loadData(): Promise<AppData> {
  const [profile, stats, results, sessions] = await Promise.all([
    getProfile(),
    getStats(),
    listResults(),
    listSessions(),
  ])
  return { profile, stats, results, sessions }
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<Snapshot>(INITIAL_SNAPSHOT)

  const reload = useCallback(async () => {
    const data = await loadData()
    setSnapshot({ ...data, ready: true })
  }, [])

  useEffect(() => {
    let active = true
    loadData()
      .then((data) => {
        if (active) {
          setSnapshot({ ...data, ready: true })
        }
      })
      .catch(() => {
        // Si la base no está disponible al montar, la interfaz parte con el estado vacío.
        if (active) {
          setSnapshot((current) => ({ ...current, ready: true }))
        }
      })
    return () => {
      active = false
    }
  }, [])

  const saveProfile = useCallback(
    async (next: Profile) => {
      await persistProfile(next)
      await reload()
    },
    [reload],
  )

  const saveStats = useCallback(
    async (next: StatsMap) => {
      await persistStats(next)
      await reload()
    },
    [reload],
  )

  const addResult = useCallback(
    async (input: NewResult) => {
      const result: Result = {
        ...input,
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
      }
      await persistResult(result)
      await reload()
      return result
    },
    [reload],
  )

  const addSession = useCallback(
    async (input: NewSession) => {
      const session: SessionLog = {
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        completed: input.completed,
      }
      await persistSession(session)
      await reload()
      return session
    },
    [reload],
  )

  const clearAll = useCallback(async () => {
    await clearStoredData()
    await reload()
  }, [reload])

  const value = useMemo<AppDataContextValue>(
    () => ({
      profile: snapshot.profile,
      stats: snapshot.stats,
      results: snapshot.results,
      sessions: snapshot.sessions,
      ready: snapshot.ready,
      reload,
      saveProfile,
      saveStats,
      addResult,
      addSession,
      clearAll,
    }),
    [snapshot, reload, saveProfile, saveStats, addResult, addSession, clearAll],
  )

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
}

export function useAppData(): AppDataContextValue {
  const context = useContext(AppDataContext)
  if (context === null) {
    throw new Error('useAppData debe usarse dentro de AppDataProvider')
  }
  return context
}
