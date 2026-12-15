import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { REFERENCE_TEXTS } from '../../content/reference'
import { useAppData } from '../../data/AppDataContext'
import { DEFAULT_PROFILE_DIFFICULTY, type Route } from '../../data/db'
import { summarize, type MetricsSummary } from '../../domain/metrics'
import { chooseRoute, startingStage, type TouchAnswer } from '../../domain/routing'
import { Exercise, type ExerciseResult } from '../practice/Exercise'
import { OnScreenKeyboard } from '../practice/OnScreenKeyboard'
import { useSettings } from '../settings/SettingsContext'

type Step = 1 | 2 | 3 | 4 | 5

type NKeyFeedback = 'ok' | 'other' | null

const TOTAL_STEPS = 5
const PLACEMENT_TEXT = REFERENCE_TEXTS[0] ?? ''
const PLACEMENT_SECONDS = 60

const STEP_TITLES: Record<Step, string> = {
  1: 'Bienvenido a strongTyping',
  2: 'Elige la distribución de tu teclado',
  3: 'Prueba de nivel',
  4: '¿Escribes con todos los dedos sin mirar el teclado?',
  5: 'Tu punto de partida',
}

const FONT_SIZE_OPTIONS = [
  { label: 'Normal', hint: '26 px', value: 26 },
  { label: 'Grande', hint: '28 px', value: 28 },
  { label: 'Muy grande', hint: '32 px', value: 32 },
] as const

const SAVE_ERROR = 'No pudimos guardar. Intenta de nuevo.'

const LAYOUT_OPTIONS = [
  {
    id: 'latam',
    label: 'Latinoamérica',
    note: 'La tilde está a la derecha de la P. La ñ, a la derecha de la L.',
  },
  {
    id: 'es',
    label: 'España',
    note: 'La tilde está a la derecha de la ñ.',
  },
] as const

const PLACEMENT_INSTRUCTION =
  'Escribe como lo haces normalmente; no importa si miras el teclado.'

const N_KEY_OK = 'La tecla ñ funciona bien en tu teclado.'
const N_KEY_OTHER =
  'Puede que el teclado de tu sistema esté en otro idioma, por ejemplo inglés. Puedes continuar igual.'

const ACCELERATED_HONEST_COPY =
  'Al principio irás más lento. Escribir con dos dedos tiene un techo; al tacto no.'

const ROUTE_COPY: Record<Route, { title: string; description: string }> = {
  aprender: {
    title: 'Ruta: Aprender desde cero',
    description:
      'Empiezas por la primera etapa. Verás lecciones cortas, tecla por tecla, a tu ritmo.',
  },
  acelerada: {
    title: 'Ruta: Acelerada',
    description:
      'Es el mismo curso, con una prueba corta al empezar cada etapa. Si la pasas, avanzas a la siguiente.',
  },
  tacto: {
    title: 'Ruta: Solo práctica',
    description:
      'Saltas el curso. Las sesiones usan ejercicios adaptados a tus teclas débiles y textos reales.',
  },
}

export function Onboarding() {
  const navigate = useNavigate()
  const { addResult, saveProfile } = useAppData()
  const { settings, update } = useSettings()

  const [step, setStep] = useState<Step>(1)
  const [testStarted, setTestStarted] = useState(false)
  const [nKeyFeedback, setNKeyFeedback] = useState<NKeyFeedback>(null)
  const [summary, setSummary] = useState<MetricsSummary | null>(null)
  const [route, setRoute] = useState<Route | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const referenceSavedRef = useRef(false)

  // En el paso de distribución se comprueba que la tecla física ñ llega como "ñ".
  useEffect(() => {
    if (step !== 2) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) {
        return
      }
      if (event.key === 'ñ' || event.key === 'Ñ') {
        setNKeyFeedback('ok')
      } else if (event.key === ';' || event.key === '`') {
        setNKeyFeedback('other')
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [step])

  const handlePlacementDone = useCallback((result: ExerciseResult) => {
    setSummary(summarize(result.strokes, result.elapsedMs))
    setStep(4)
  }, [])

  const handleAnswer = (answer: TouchAnswer) => {
    if (summary === null) {
      return
    }
    setRoute(chooseRoute({ wpm: summary.wpm, accuracy: summary.accuracy }, answer))
    setStep(5)
  }

  const handleFinish = async () => {
    if (summary === null || route === null || saving) {
      return
    }
    setSaving(true)
    setSaveError(null)
    const stageId = startingStage(route)
    try {
      if (!referenceSavedRef.current) {
        await addResult({
          kind: 'reference',
          stageId,
          wpm: summary.wpm,
          accuracy: summary.accuracy,
          chars: summary.chars,
          errors: summary.errors,
        })
        referenceSavedRef.current = true
      }
      await saveProfile({
        createdAt: new Date().toISOString(),
        route,
        stageId,
        difficulty: DEFAULT_PROFILE_DIFFICULTY,
        onboarded: true,
      })
      navigate('/', { replace: true })
    } catch {
      setSaving(false)
      setSaveError(SAVE_ERROR)
    }
  }

  return (
    <section className="onboarding" aria-labelledby="onboarding-title">
      <p className="onboarding__step">
        Paso {step} de {TOTAL_STEPS}
      </p>
      <h1 id="onboarding-title" className="onboarding__title">
        {STEP_TITLES[step]}
      </h1>

      {step === 1 && (
        <>
          <p className="onboarding__lead">
            Antes de empezar, elige el tamaño de letra que te resulte más cómodo.
          </p>
          <div
            className="choice-group choice-group--row"
            role="group"
            aria-label="Tamaño de letra"
          >
            {FONT_SIZE_OPTIONS.map((option) => {
              const selected = settings.fontSize === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  className="choice-button"
                  aria-pressed={selected}
                  aria-label={`${option.label} ${option.hint}`}
                  onClick={() => update({ fontSize: option.value })}
                >
                  <span className="choice-button__label">{option.label}</span>
                  <span className="choice-button__hint">{option.hint}</span>
                  {selected && (
                    <span className="choice-button__mark" aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          <p className="onboarding__sample">Así se verá el texto de práctica.</p>
          <div className="onboarding__actions">
            <button
              type="button"
              className="button button--primary button--large"
              onClick={() => setStep(2)}
            >
              Continuar
            </button>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <p className="onboarding__lead">
            Elige la que se parezca al teclado de tu computador. Puedes cambiarla después en
            Ajustes.
          </p>
          <div className="layout-options" role="group" aria-label="Distribución del teclado">
            {LAYOUT_OPTIONS.map((option) => {
              const selected = settings.layout === option.id
              return (
                <div
                  key={option.id}
                  className="layout-option"
                  data-selected={selected ? 'true' : undefined}
                >
                  <button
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
                  <p className="layout-option__note">{option.note}</p>
                  <div className="onboarding__layout-preview" aria-hidden="true">
                    <OnScreenKeyboard layout={option.id} />
                  </div>
                </div>
              )
            })}
          </div>
          <div className="onboarding__key-test">
            <h2 className="onboarding__subtitle">Presiona la tecla ñ</h2>
            <p className="onboarding__note">
              Así comprobamos que tu teclado escribe la ñ como esperamos.
            </p>
            {nKeyFeedback === 'ok' && (
              <p className="onboarding__feedback" role="status">
                {N_KEY_OK}
              </p>
            )}
            {nKeyFeedback === 'other' && (
              <p className="onboarding__feedback onboarding__feedback--warning" role="status">
                {N_KEY_OTHER}
              </p>
            )}
          </div>
          <div className="onboarding__actions">
            <button
              type="button"
              className="button button--primary button--large"
              onClick={() => setStep(3)}
            >
              Continuar
            </button>
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <p className="onboarding__instruction">{PLACEMENT_INSTRUCTION}</p>
          {testStarted ? (
            <Exercise
              text={PLACEMENT_TEXT}
              durationSec={PLACEMENT_SECONDS}
              hideKeyboard
              onDone={handlePlacementDone}
            />
          ) : (
            <>
              <p className="onboarding__note">
                La prueba dura un minuto. Al terminar verás tu velocidad y tu precisión.
              </p>
              <div className="onboarding__actions">
                <button
                  type="button"
                  className="button button--primary button--large"
                  onClick={() => setTestStarted(true)}
                >
                  Comenzar prueba
                </button>
              </div>
            </>
          )}
        </>
      )}

      {step === 4 && (
        <>
          <p className="onboarding__lead">
            Con tu respuesta y la prueba, elegimos por dónde empezar.
          </p>
          <div
            className="onboarding__answers"
            role="group"
            aria-label="Respuesta sobre cómo escribes"
          >
            <button
              type="button"
              className="button button--large"
              onClick={() => handleAnswer('si')}
            >
              Sí
            </button>
            <button
              type="button"
              className="button button--large"
              onClick={() => handleAnswer('aveces')}
            >
              A veces
            </button>
            <button
              type="button"
              className="button button--large"
              onClick={() => handleAnswer('no')}
            >
              No, miro el teclado
            </button>
          </div>
        </>
      )}

      {step === 5 && summary !== null && route !== null && (
        <div className="onboarding__result">
          <dl className="onboarding__metrics">
            <div className="onboarding__metric">
              <dt>Velocidad</dt>
              <dd>{Math.round(summary.wpm)} PPM</dd>
            </div>
            <div className="onboarding__metric">
              <dt>Precisión</dt>
              <dd>{Math.round(summary.accuracy * 100)} %</dd>
            </div>
          </dl>
          <div className="onboarding__route">
            <h2 className="onboarding__route-title">{ROUTE_COPY[route].title}</h2>
            {route === 'acelerada' && (
              <p className="onboarding__honest">{ACCELERATED_HONEST_COPY}</p>
            )}
            <p className="onboarding__route-text">{ROUTE_COPY[route].description}</p>
            {route === 'acelerada' && (
              <button type="button" className="button" onClick={() => setRoute('tacto')}>
                Prefiero solo practicar
              </button>
            )}
          </div>
          {saveError !== null && (
            <p className="save-error" role="alert">
              {saveError}
            </p>
          )}
          <div className="onboarding__actions">
            <button
              type="button"
              className="button button--primary button--large"
              onClick={() => {
                void handleFinish()
              }}
              disabled={saving}
            >
              Empezar
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
