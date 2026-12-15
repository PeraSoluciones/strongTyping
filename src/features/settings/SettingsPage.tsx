import { useRef, useState, type ChangeEvent } from 'react'
import { importData, exportData } from '../../data/backup'
import { useAppData } from '../../data/AppDataContext'
import type { Route } from '../../data/db'
import { localDay } from '../../domain/progress'
import { startingStage } from '../../domain/routing'
import { useSettings } from './SettingsContext'

const FONT_SIZES = [20, 24, 26, 28, 32] as const

const THEME_OPTIONS = [
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Oscuro' },
] as const

const LAYOUT_OPTIONS = [
  { id: 'latam', label: 'Latinoamérica' },
  { id: 'es', label: 'España' },
] as const

const ROUTE_OPTIONS: { id: Route; title: string; description: string }[] = [
  {
    id: 'aprender',
    title: 'Aprender desde cero',
    description:
      'Empiezas por la primera etapa. Verás lecciones cortas, tecla por tecla, a tu ritmo.',
  },
  {
    id: 'acelerada',
    title: 'Acelerada',
    description:
      'Es el mismo curso, con una prueba corta al empezar cada etapa. Si la pasas, avanzas a la siguiente.',
  },
  {
    id: 'tacto',
    title: 'Solo práctica',
    description:
      'Saltas el curso. Las sesiones usan ejercicios adaptados a tus teclas débiles y textos reales.',
  },
]

const ROUTE_NOTE =
  'Solo práctica salta las lecciones del curso. Si vuelves a Aprender o Acelerada desde Solo práctica, empiezas en la etapa 1.'
const LAYOUT_NOTE =
  'Latinoamérica tiene la tilde a la derecha de la P; España, a la derecha de la ñ.'
const DATA_NOTE =
  'Tus datos se guardan solo en este navegador. Puedes descargarlos para tener una copia.'
const CLEAR_PROMPT =
  'Esto borra tu perfil, tu progreso y tus ajustes guardados en este navegador. No se puede deshacer. ¿Quieres continuar?'
const SAVE_ERROR = 'No pudimos guardar. Intenta de nuevo.'

type Feedback = { tone: 'ok' | 'error'; text: string }
type PendingImport = { name: string; json: string }

type ToggleOptionGroupProps = {
  label: string
  hint?: string
  value: boolean
  onChange: (value: boolean) => void
}

function ToggleOptionGroup({ label, hint, value, onChange }: ToggleOptionGroupProps) {
  return (
    <div className="settings__field">
      <p className="settings__label">{label}</p>
      {hint !== undefined && <p className="settings__hint">{hint}</p>}
      <div className="choice-group choice-group--row" role="group" aria-label={label}>
        <button
          type="button"
          className="choice-button"
          aria-pressed={value}
          onClick={() => onChange(true)}
        >
          <span className="choice-button__label">Sí</span>
          {value && (
            <span className="choice-button__mark" aria-hidden="true">
              ✓
            </span>
          )}
        </button>
        <button
          type="button"
          className="choice-button"
          aria-pressed={!value}
          onClick={() => onChange(false)}
        >
          <span className="choice-button__label">No</span>
          {!value && (
            <span className="choice-button__mark" aria-hidden="true">
              ✓
            </span>
          )}
        </button>
      </div>
    </div>
  )
}

function clearStoredKeys(): void {
  try {
    const keys: string[] = []
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (key !== null && key.startsWith('st.')) {
        keys.push(key)
      }
    }
    for (const key of keys) {
      localStorage.removeItem(key)
    }
  } catch {
    // Sin almacenamiento disponible no hay nada que limpiar.
  }
}

export function SettingsPage() {
  const { profile, reload, saveProfile, clearAll } = useAppData()
  const { settings, update, reloadFromStorage } = useSettings()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [routeMessage, setRouteMessage] = useState<string | null>(null)
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null)
  const [confirmingClear, setConfirmingClear] = useState(false)
  const [busy, setBusy] = useState(false)

  const handleRouteChange = async (route: Route) => {
    if (profile === null || route === profile.route) {
      return
    }
    const resetsToFirstStage = profile.route === 'tacto' && route !== 'tacto'
    const resetsStage = resetsToFirstStage || route === 'tacto'
    const nextProfile = resetsStage
      ? { ...profile, route, stageId: startingStage(route) }
      : { ...profile, route }
    try {
      await saveProfile(nextProfile)
      setRouteMessage(
        resetsToFirstStage ? 'Ruta guardada. Empiezas en la etapa 1.' : 'Ruta guardada.',
      )
    } catch {
      setRouteMessage(SAVE_ERROR)
    }
  }

  const handleExport = async () => {
    setFeedback(null)
    try {
      const json = await exportData()
      const filename = `strongtyping-${localDay(new Date().toISOString())}.json`
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.append(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      setFeedback({ tone: 'ok', text: 'Archivo descargado.' })
    } catch {
      setFeedback({ tone: 'error', text: 'No pudimos preparar el archivo. Intenta de nuevo.' })
    }
  }

  const openFilePicker = () => {
    setFeedback(null)
    setPendingImport(null)
    setConfirmingClear(false)
    fileInputRef.current?.click()
  }

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (file === undefined) {
      return
    }
    setFeedback(null)
    try {
      const json = await file.text()
      setPendingImport({ name: file.name, json })
    } catch {
      setFeedback({ tone: 'error', text: 'No pudimos leer el archivo. Intenta de nuevo.' })
    }
  }

  const confirmImport = async () => {
    if (pendingImport === null || busy) {
      return
    }
    setBusy(true)
    setFeedback(null)
    try {
      const outcome = await importData(pendingImport.json)
      if (!outcome.ok) {
        setPendingImport(null)
        setFeedback({ tone: 'error', text: outcome.error })
        return
      }
      await reload()
      reloadFromStorage()
      setPendingImport(null)
      setFeedback({
        tone: 'ok',
        text: 'Datos cargados. Tu perfil, tu progreso y tus ajustes se reemplazaron.',
      })
    } catch {
      setFeedback({ tone: 'error', text: SAVE_ERROR })
    } finally {
      setBusy(false)
    }
  }

  const startClear = () => {
    setFeedback(null)
    setPendingImport(null)
    setConfirmingClear(true)
  }

  const confirmClear = async () => {
    if (busy) {
      return
    }
    setBusy(true)
    setFeedback(null)
    try {
      await clearAll()
      clearStoredKeys()
      await reload()
      reloadFromStorage()
    } catch {
      setFeedback({ tone: 'error', text: SAVE_ERROR })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="settings" aria-labelledby="settings-title">
      <h1 id="settings-title" className="settings__title">
        Ajustes
      </h1>

      <div className="settings__section">
        <h2 className="settings__section-title">Tamaño de letra</h2>
        <div className="choice-group choice-group--row" role="group" aria-label="Tamaño de letra">
          {FONT_SIZES.map((size) => {
            const selected = settings.fontSize === size
            return (
              <button
                key={size}
                type="button"
                className="choice-button"
                aria-pressed={selected}
                onClick={() => update({ fontSize: size })}
              >
                <span className="choice-button__label">{`${size} px`}</span>
                {selected && (
                  <span className="choice-button__mark" aria-hidden="true">
                    ✓
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <p className="settings__preview">Así se verá el texto de práctica.</p>
      </div>

      <div className="settings__section">
        <h2 className="settings__section-title">Tema</h2>
        <div className="choice-group choice-group--row" role="group" aria-label="Tema">
          {THEME_OPTIONS.map((option) => {
            const selected = settings.theme === option.id
            return (
              <button
                key={option.id}
                type="button"
                className="choice-button"
                aria-pressed={selected}
                onClick={() => update({ theme: option.id })}
              >
                <span className="choice-button__label">{option.label}</span>
                {selected && (
                  <span className="choice-button__mark" aria-hidden="true">
                    ✓
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      <div className="settings__section">
        <h2 className="settings__section-title">Guía y sonido</h2>
        <ToggleOptionGroup
          label="Mostrar teclado en pantalla"
          value={settings.showKeyboard}
          onChange={(value) => update({ showKeyboard: value })}
        />
        <ToggleOptionGroup
          label="Mostrar manos guía"
          value={settings.showHands}
          onChange={(value) => update({ showHands: value })}
        />
        <ToggleOptionGroup
          label="Sonido de tecla"
          hint="Un click suave al acertar cada tecla. Sin sonido de error."
          value={settings.keySound}
          onChange={(value) => update({ keySound: value })}
        />
      </div>

      <div className="settings__section">
        <h2 className="settings__section-title">Teclado</h2>
        <div
          className="choice-group choice-group--row"
          role="group"
          aria-label="Distribución del teclado"
        >
          {LAYOUT_OPTIONS.map((option) => {
            const selected = settings.layout === option.id
            return (
              <button
                key={option.id}
                type="button"
                className="choice-button"
                aria-pressed={selected}
                onClick={() => update({ layout: option.id })}
              >
                <span className="choice-button__label">{option.label}</span>
                {selected && (
                  <span className="choice-button__mark" aria-hidden="true">
                    ✓
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <p className="settings__note">{LAYOUT_NOTE}</p>
      </div>

      <div className="settings__section">
        <h2 className="settings__section-title">Ruta de aprendizaje</h2>
        <div className="settings__options" role="group" aria-label="Ruta de aprendizaje">
          {ROUTE_OPTIONS.map((option) => {
            const selected = profile?.route === option.id
            return (
              <button
                key={option.id}
                type="button"
                className="choice-button"
                aria-pressed={selected}
                disabled={profile === null}
                onClick={() => {
                  void handleRouteChange(option.id)
                }}
              >
                <span className="choice-button__label">{option.title}</span>
                <span className="choice-button__hint">{option.description}</span>
                {selected && (
                  <span className="choice-button__mark" aria-hidden="true">
                    ✓
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <p className="settings__note">{ROUTE_NOTE}</p>
        {routeMessage !== null && (
          <p
            className={
              routeMessage === SAVE_ERROR
                ? 'settings__feedback settings__feedback--error'
                : 'settings__feedback'
            }
            role={routeMessage === SAVE_ERROR ? 'alert' : 'status'}
          >
            {routeMessage}
          </p>
        )}
      </div>

      <div className="settings__section">
        <h2 className="settings__section-title">Tus datos</h2>
        <p className="settings__note">{DATA_NOTE}</p>
        <div className="settings__actions">
          <button
            type="button"
            className="button button--large"
            disabled={busy}
            onClick={() => {
              void handleExport()
            }}
          >
            Descargar mis datos
          </button>
          <button type="button" className="button button--large" disabled={busy} onClick={openFilePicker}>
            Cargar datos
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(event) => {
              void handleFileChange(event)
            }}
          />
          <button type="button" className="button button--large" disabled={busy} onClick={startClear}>
            Borrar todo
          </button>
        </div>

        {pendingImport !== null && (
          <div className="settings__confirm">
            <p>{`El archivo «${pendingImport.name}» reemplaza tu perfil, tu progreso y tus ajustes actuales. ¿Quieres continuar?`}</p>
            <div className="settings__actions">
              <button
                type="button"
                className="button button--primary"
                disabled={busy}
                onClick={() => {
                  void confirmImport()
                }}
              >
                Sí, reemplazar
              </button>
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => setPendingImport(null)}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {confirmingClear && (
          <div className="settings__confirm">
            <p>{CLEAR_PROMPT}</p>
            <div className="settings__actions">
              <button
                type="button"
                className="button button--primary"
                disabled={busy}
                onClick={() => {
                  void confirmClear()
                }}
              >
                Sí, borrar todo
              </button>
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => setConfirmingClear(false)}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {feedback !== null && (
          <p
            className={
              feedback.tone === 'error'
                ? 'settings__feedback settings__feedback--error'
                : 'settings__feedback'
            }
            role={feedback.tone === 'error' ? 'alert' : 'status'}
          >
            {feedback.text}
          </p>
        )}
      </div>
    </section>
  )
}
