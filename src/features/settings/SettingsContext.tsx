import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

export type Settings = {
  fontSize: number
  theme: 'light' | 'dark'
  showKeyboard: boolean
  showHands: boolean
  keySound: boolean
  layout: 'latam' | 'es'
}

export const DEFAULT_SETTINGS: Settings = {
  fontSize: 26,
  theme: 'light',
  showKeyboard: true,
  showHands: true,
  keySound: false,
  layout: 'latam',
}

const SETTINGS_STORAGE_KEY = 'st.settings'
const MIN_FONT_SIZE = 20
const MAX_FONT_SIZE = 32

type SettingsContextValue = {
  settings: Settings
  update: (patch: Partial<Settings>) => void
  reloadFromStorage: () => void
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

function sanitizeSettings(value: unknown): Settings {
  if (typeof value !== 'object' || value === null) {
    return DEFAULT_SETTINGS
  }
  const raw = value as Record<string, unknown>

  return {
    fontSize:
      typeof raw.fontSize === 'number' && Number.isFinite(raw.fontSize)
        ? Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, Math.round(raw.fontSize)))
        : DEFAULT_SETTINGS.fontSize,
    theme: raw.theme === 'dark' || raw.theme === 'light' ? raw.theme : DEFAULT_SETTINGS.theme,
    showKeyboard:
      typeof raw.showKeyboard === 'boolean' ? raw.showKeyboard : DEFAULT_SETTINGS.showKeyboard,
    showHands: typeof raw.showHands === 'boolean' ? raw.showHands : DEFAULT_SETTINGS.showHands,
    keySound: typeof raw.keySound === 'boolean' ? raw.keySound : DEFAULT_SETTINGS.keySound,
    layout: raw.layout === 'es' || raw.layout === 'latam' ? raw.layout : DEFAULT_SETTINGS.layout,
  }
}

function loadSettings(): Settings {
  try {
    const stored = localStorage.getItem(SETTINGS_STORAGE_KEY)
    return stored === null ? DEFAULT_SETTINGS : sanitizeSettings(JSON.parse(stored))
  } catch {
    return DEFAULT_SETTINGS
  }
}

function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Si el almacenamiento no está disponible, los ajustes siguen en memoria.
  }
}

function applySettings(settings: Settings): void {
  const root = document.documentElement
  root.dataset.theme = settings.theme
  root.style.setProperty('--practice-size', `${settings.fontSize}px`)
  root.style.setProperty(
    '--font-scale',
    String(Number((settings.fontSize / DEFAULT_SETTINGS.fontSize).toFixed(3))),
  )
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(loadSettings)
  // Recargar desde localStorage no debe reescribir clave: tras importar o borrar, el almacenamiento manda.
  const persistRef = useRef(true)

  useEffect(() => {
    applySettings(settings)
    if (persistRef.current) {
      saveSettings(settings)
    }
  }, [settings])

  const update = useCallback((patch: Partial<Settings>) => {
    persistRef.current = true
    setSettings((current) => sanitizeSettings({ ...current, ...patch }))
  }, [])

  const reloadFromStorage = useCallback(() => {
    persistRef.current = false
    setSettings(loadSettings())
  }, [])

  const value = useMemo<SettingsContextValue>(
    () => ({ settings, update, reloadFromStorage }),
    [settings, update, reloadFromStorage],
  )

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext)
  if (context === null) {
    throw new Error('useSettings debe usarse dentro de SettingsProvider')
  }
  return context
}
